import { create } from "zustand";
import { estimateCost } from "@/api/aiApi";
import { asAiError, totalTokens, type AiError } from "@/api/aiContract";
import { runAiAction } from "@/api/aiStream";
import { describeAiError, reportAiError, syncQuota } from "@/store/aiErrors";
import { computeReadiness } from "@/hooks/useDmpReadiness";
import { isActive } from "@/config/plan-mode";
import { useDmpStore } from "@/store/dmpStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import {
  currentSession,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";
import {
  useAiThread,
  type ThreadTicket,
  type ThreadTurn,
} from "@/store/aiThread";
import {
  guardBeforeApply,
  notOpen,
  type ChatProposal,
  type GuardResult,
  type ToolContext,
} from "@/store/chatTools";

export type ChatMessage = ThreadTurn;
const makeId = () => Math.random().toString(36).substring(2, 10);

export const estimateTurn = (message: string): number =>
  message.trim() ? estimateCost.chat(message) : 0;

interface ChatState {
  isThinking: boolean;
  /** The thread the reply in flight belongs to, so only it says "Thinking…". */
  pendingTicket: ThreadTicket | null;
  /**
   * Stops waiting for the reply in flight. The server has already processed
   * the prompt, so those tokens still count — the quota is re-read after.
   */
  stop: () => void;
  // Every action names the plan whose thread it's about: the one the
  // screen shows (F5 layer 2). Nothing happens without one; there's no
  // fallback to the plan open in the editor or the one last opened.
  send: (
    dmpId: string | null,
    text: string,
    scope?: { section?: string },
  ) => Promise<void>;
  suggestChanges: (input: SuggestInput) => Promise<SuggestResult | null>;
  /** Applies only while `dmpId` is the plan open in the editor. */
  acceptProposal: (
    dmpId: string | null,
    messageId: string,
    proposalId: string,
  ) => void;
  rejectProposal: (
    dmpId: string | null,
    messageId: string,
    proposalId: string,
  ) => void;
  /** Applies only while `dmpId` is the plan open in the editor. */
  acceptAll: (dmpId: string | null, messageId: string) => void;
  clear: (dmpId: string | null) => void;
}

/**
 * What a failure's text was made from, to show it in another language; none
 * for the service's own reason, which stays in the service's words.
 */
const noticeOf = (e: AiError): ThreadTurn["notice"] => {
  switch (e.code) {
    case "aborted":
      return { key: "chat.stopped" };
    case "network":
      return { key: "error.aiNetwork" };
    case "quota_exceeded":
      return e.resets_at
        ? { key: "error.quotaSpentUntil", resetsAt: e.resets_at }
        : { key: "error.quotaSpent" };
    default:
      return undefined;
  }
};

const withStatus = (
  entry: ThreadTurn,
  match: (p: ChatProposal) => boolean,
  status: ChatProposal["status"],
  refusal?: GuardResult,
): ThreadTurn => ({
  ...entry,
  proposals: (entry.proposals ?? []).map((p) =>
    match(p) && p.status === "pending"
      ? {
          ...p,
          status,
          ...(refusal
            ? { staleReason: refusal.reason, stale: refusal.stale }
            : {}),
        }
      : p,
  ),
});

/**
 * What a proposal from `dmpId`'s thread is checked against: that plan in the
 * editor. Null unless it's the plan open there, so a proposal is never
 * checked (or applied) against another plan's draft.
 */
const contextFor = (dmpId: string | null): ToolContext | null => {
  const dmp = useDmpStore.getState();
  if (!dmpId || dmp.openDmpId !== dmpId) return null;
  return {
    draft: dmp.draft,
    planActive: isActive(dmp.status),
    unmet: computeReadiness(dmp.draft).unmetItems.map((i) => i.label),
    activity: thread()
      .entriesFor(dmpId)
      .filter((e) => e.kind === "event")
      .map((e) => ({
        summary: (e as { summary: string }).summary,
        token_count: (e as { token_count: number }).token_count,
      })),
  };
};

/**
 * Applies a proposal from `dmpId`'s thread to that plan. The plan store
 * ignores the change unless `dmpId` is the plan open in the editor.
 */
const applyProposal = (dmpId: string | null, proposal: ChatProposal) => {
  const dmp = useDmpStore.getState();

  if (proposal.kind === "task") {
    const task = proposal.task;
    if (!task) return;
    if (!dmpId) return;
    void useTaskStore.getState().addTask({
      dmp_id: dmpId,
      title: task.title,
      details: task.details,
      lifecycle_stage: task.lifecycle_stage,
      priority: task.priority,
    });
    return;
  }

  if (proposal.datasetId && proposal.datasetField) {
    const dataset = (dmp.draft.dataset ?? []).find(
      (d) => d.dataset_id === proposal.datasetId,
    );
    if (!dataset) return;

    dmp.updateDataset(
      dmpId,
      proposal.datasetId,
      proposal.preservationField
        ? {
            preservation: {
              ...dataset.preservation,
              [proposal.preservationField]: proposal.value,
            },
          }
        : ({ [proposal.datasetField]: proposal.value } as never),
    );
    return;
  }

  if (proposal.path) {
    dmp.setField(dmpId, proposal.path as never, proposal.value as never);
  }
};

export interface SuggestInput {
  /** The plan whose fields are rewritten: the one the screen shows. */
  dmpId: string | null;
  source: "proposal" | "current";
  direction: string;
  filename?: string;
  targetIds?: string[];
}

export interface SuggestResult {
  entryId: string;
  /** Ready to review. */
  proposals: number;
  rejected: number;
  /** Came back after the plan had moved on; shown, marked out of date. */
  stale: number;
}

const thread = () => useAiThread.getState();

/** The request in flight, so Stop can reach it. One at a time. */
let controller: AbortController | null = null;

const begin = () => {
  controller = new AbortController();
  return controller.signal;
};

/** Spend was counted by the server; ask it what's left. */
const settle = (set: (s: Partial<ChatState>) => void) => {
  controller = null;
  set({ isThinking: false, pendingTicket: null });
  syncQuota();
};

export const useChatStore = create<ChatState>((set, get) => ({
  isThinking: false,
  pendingTicket: null,

  stop: () => controller?.abort(),

  send: async (planId, text, scope) => {
    const trimmed = text.trim();
    if (!planId || !trimmed || get().isThinking) return;

    // The question, and its answer, belong to the plan it was asked about,
    // and to the person who asked (audit F-2).
    const session = currentSession();
    const ticket = thread().ticket(planId);
    const pendingId = makeId();
    thread().append(ticket.scope, {
      id: pendingId,
      kind: "user",
      text: trimmed,
      at: new Date(),
    });
    set({ isThinking: true, pendingTicket: ticket });
    const signal = begin();

    try {
      // Pending edits first, so the assistant reads the plan as it is.
      await useDmpStore.getState().flushDraft(planId);
      await runAiAction(
        ticket.scope,
        "chat",
        {
          message: trimmed,
          ...(scope?.section ? { section: scope.section } : {}),
        },
        { signal },
      );
      // The server wrote both turns; show its copy.
      await thread().reload(thread().resolve(ticket));
    } catch (err) {
      // Stopped by a change of person: nothing of it is kept for the next.
      if (!isCurrentSession(session)) return;
      const e = asAiError(err);
      thread().append(thread().resolve(ticket), {
        id: makeId(),
        kind: "assistant",
        text:
          e.code === "aborted"
            ? "Stopped. Tokens already used still count."
            : describeAiError(e),
        notice: noticeOf(e),
        token_count: totalTokens(e.usage) || undefined,
        at: new Date(),
        ...(e.code === "aborted"
          ? { stopped: true }
          : { failed: { retryable: e.retryable, request: trimmed } }),
      });
    } finally {
      // The next person's chat, if any, isn't this one's to settle.
      if (isCurrentSession(session)) settle(set);
    }
  },

  suggestChanges: async ({ dmpId, source, direction, filename, targetIds }) => {
    if (get().isThinking) return null;
    const dmp = useDmpStore.getState();
    // The fields come from the editor's draft: only for the plan it holds.
    if (!dmpId || dmp.openDmpId !== dmpId) return null;
    const scope = dmpId;
    const targets = dmp
      .eligibleBatchTargets()
      .filter((t) => (targetIds ?? []).includes(t.id));
    if (source === "current" && targets.length === 0) return null;

    const session = currentSession();
    const ticket = thread().ticket(scope);
    set({ isThinking: true, pendingTicket: ticket });
    const signal = begin();
    try {
      await dmp.flushDraft(scope);
      const result = await runAiAction(
        scope,
        "suggest",
        {
          source,
          direction: direction.trim() || undefined,
          ...(source === "proposal" && filename ? { filename } : {}),
          ...(source === "current"
            ? {
                fields: targets.map((t) => ({
                  path:
                    t.scope === "dmp"
                      ? t.key
                      : `dataset[${(dmp.draft.dataset ?? []).findIndex((d) => d.dataset_id === t.datasetId)}].${t.key}`,
                  label: t.label,
                  text: t.value,
                })),
              }
            : {}),
        },
        { signal },
      );
      await thread().reload(scope);
      const turn = thread()
        .entriesFor(scope)
        .find((e) => e.id === result.entryId) as ThreadTurn | undefined;
      const proposals = turn?.proposals ?? [];
      const stale = proposals.filter((p) => p.status === "stale").length;
      return {
        entryId: result.entryId ?? "",
        proposals: proposals.length - stale,
        rejected: 0,
        stale,
      };
    } catch (err) {
      if (!isCurrentSession(session)) return null;
      reportAiError(err, {
        title: "aiAction.draftChangesFailed",
        retry: () =>
          void get().suggestChanges({
            dmpId,
            source,
            direction,
            filename,
            targetIds,
          }),
      });
      return null;
    } finally {
      if (isCurrentSession(session)) settle(set);
    }
  },

  acceptProposal: (scope, messageId, proposalId) => {
    const ctx = contextFor(scope);
    if (!scope || !ctx) return;
    const entry = thread()
      .entriesFor(scope)
      .find((e) => e.id === messageId) as ThreadTurn | undefined;
    const proposal = entry?.proposals?.find((p) => p.id === proposalId);
    if (!proposal || proposal.status !== "pending") return;
    const guard = guardBeforeApply(proposal, ctx);
    if (!guard.ok) {
      thread().updateEntry(scope, messageId, (e) =>
        withStatus(e as ThreadTurn, (p) => p.id === proposalId, "stale", guard),
      );
      return;
    }

    applyProposal(scope, proposal);
    thread().updateEntry(scope, messageId, (e) =>
      withStatus(e as ThreadTurn, (p) => p.id === proposalId, "accepted"),
    );
  },

  rejectProposal: (scope, messageId, proposalId) => {
    if (!scope) return;
    thread().updateEntry(scope, messageId, (e) =>
      withStatus(e as ThreadTurn, (p) => p.id === proposalId, "rejected"),
    );
  },

  acceptAll: (scope, messageId) => {
    if (!scope || !contextFor(scope)) return;
    const entry = thread()
      .entriesFor(scope)
      .find((e) => e.id === messageId) as ThreadTurn | undefined;
    const pending = (entry?.proposals ?? []).filter(
      (p) => p.status === "pending",
    );

    const outcomes = new Map<string, GuardResult>();
    pending.forEach((proposal) => {
      // Re-read for each: the one before may have changed the draft.
      const ctx = contextFor(scope);
      const guard = ctx ? guardBeforeApply(proposal, ctx) : notOpen();
      if (guard.ok) applyProposal(scope, proposal);
      outcomes.set(proposal.id, guard);
    });

    thread().updateEntry(scope, messageId, (e) => {
      const turn = e as ThreadTurn;
      return {
        ...turn,
        proposals: (turn.proposals ?? []).map((p) => {
          const outcome = outcomes.get(p.id);
          if (!outcome) return p;
          return outcome.ok
            ? { ...p, status: "accepted" as const }
            : {
                ...p,
                status: "stale" as const,
                staleReason: outcome.reason,
                stale: outcome.stale,
              };
        }),
      };
    });

    const skipped = [...outcomes.values()].filter((o) => !o.ok).length;
    if (skipped > 0) {
      useToastStore.getState().toast({
        title: {
          key:
            skipped === 1
              ? "chatAction.notAppliedOne"
              : "chatAction.notAppliedOther",
          vars: { count: skipped },
        },
        description: { key: "chatAction.notAppliedBody" },
      });
    }
  },

  clear: (dmpId) => {
    if (dmpId) thread().clear(dmpId);
  },
}));

// A question still running when the person signed in changes is stopped:
// its answer is the previous person's (audit F-2).
onSessionChange(() => {
  controller?.abort();
  controller = null;
  useChatStore.setState({ isThinking: false, pendingTicket: null });
});
