import { create } from "zustand";
import { dccApi, type DccMode } from "@/api/dccApi";
import { itemById } from "@/config/dcc";
import type { DccAnswer, DccSuggestion } from "@/config/dcc/types";
import {
  planWrites,
  type DccFieldChange,
  type WritePlan,
} from "@/config/dcc/writes";
import { useAuthStore } from "@/store/authStore";
import {
  currentSession,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";
import {
  editorStamp,
  isEditorStampCurrent,
  useDmpStore,
} from "@/store/dmpStore";
import type { DmpStatus as DmpStatusEnum } from "@/schemas/shared";
import type { DmpDraft } from "@/types/dmp";
import type { z } from "zod";

type DmpStatus = z.infer<typeof DmpStatusEnum>;

/**
 * The DCC answers of the plan that is open. Choosing an option that writes to
 * the plan goes through the plan store's own actions, so autosave, conflict
 * handling and held-back logic apply exactly as for a hand edit.
 */

export type ConfirmWrite = (plan: WritePlan) => Promise<boolean>;

interface DccState {
  dmpId: string | null;
  mode: DccMode | null;
  answers: Record<string, DccAnswer>;
  suggestions: Record<string, DccSuggestion>;
  status: "idle" | "loading" | "ready" | "error";
  load: (dmpId: string) => Promise<void>;
  /**
   * "saved" once the answer is saved for its plan, also when the checklist
   * moved to another plan meanwhile (it's then not shown there); "cancelled"
   * when nothing was written (audit F-5), or when someone else signed in
   * meanwhile: the outcome isn't theirs to see (F9-2).
   */
  choose: (
    itemId: string,
    optionIds: string[],
    opts: { datasetIds?: string[]; confirm: ConfirmWrite },
  ) => Promise<"saved" | "cancelled" | "error">;
  answerOther: (itemId: string, text: string) => Promise<void>;
  skip: (itemId: string) => Promise<void>;
  clear: (itemId: string) => Promise<void>;
  confirmItem: (itemId: string) => Promise<void>;
  reapplyAll: (confirm: ConfirmWrite) => Promise<boolean>;
  freshFromAnalysis: boolean;
  setFreshFromAnalysis: (fresh: boolean) => void;
  /** Replaces the AI suggestions, keyed by item id. */
  setSuggestions: (list: DccSuggestion[]) => void;
}

/** A plan waiting for approval can't be edited. */
export const isDccEditable = (status: DmpStatus): boolean => status !== "pending";

type Obj = Record<string, unknown>;

/** The open DCC plan is the plan in the plan store, and it can be edited. */
const canWrite = (dmpId: string | null): dmpId is string =>
  dmpId !== null &&
  useDmpStore.getState().openDmpId === dmpId &&
  isDccEditable(useDmpStore.getState().status);

const byItem = <T extends { item_id: string }>(list: T[]) =>
  Object.fromEntries(list.map((x) => [x.item_id, x])) as Record<string, T>;

const needsConfirm = (plan: WritePlan) =>
  plan.conflicts.length > 0 ||
  (plan.majorTrigger && useDmpStore.getState().activeVersion() !== undefined);

/** Sets `value` at a dotted path inside a copy of `node`, keeping siblings. */
const setPath = (node: Obj, field: string, value: unknown): Obj => {
  const [head, ...rest] = field.split(".");
  if (rest.length === 0) return { ...node, [head]: value };
  const child = (node[head] as Obj | undefined) ?? {};
  return { ...node, [head]: setPath(child, rest.join("."), value) };
};

/** Applies one change to a dataset object, returning the new dataset. */
const applyToDataset = (dataset: Obj, change: DccFieldChange): Obj => {
  if (change.write.field === "distribution.license") {
    const list = (dataset.distribution as Obj[] | undefined) ?? [];
    return {
      ...dataset,
      distribution: list.map((dist, i) => {
        const id = (dist.distribution_id as string | undefined) ?? `#${i}`;
        return id === change.distributionId ? { ...dist, license: change.to } : dist;
      }),
    };
  }
  return setPath(dataset, change.write.field, change.to);
};

const datasetsOf = (): Obj[] =>
  ((useDmpStore.getState().draft as unknown as { dataset?: Obj[] }).dataset ?? []);

const applyPlan = (dmpId: string, plan: WritePlan) => {
  const planChanges = plan.changes.filter((c) => c.write.target === "plan");
  for (const change of planChanges) {
    useDmpStore
      .getState()
      .setField(dmpId, change.write.field as keyof DmpDraft, change.to as never);
  }

  const datasetChanges = plan.changes.filter(
    (c) => c.write.target === "dataset" && c.datasetId !== undefined,
  );
  const realIds = [
    ...new Set(
      datasetChanges
        .map((c) => c.datasetId as string)
        .filter((id) => !id.startsWith("#")),
    ),
  ];
  for (const id of realIds) {
    const current = datasetsOf().find((d) => d.dataset_id === id);
    if (!current) continue;
    let next = current;
    for (const change of datasetChanges.filter((c) => c.datasetId === id)) {
      next = applyToDataset(next, change);
    }
    const patch: Obj = {};
    for (const key of Object.keys(next)) {
      if (next[key] !== current[key]) patch[key] = next[key];
    }
    useDmpStore.getState().updateDataset(dmpId, id, patch);
  }

  const indexed = datasetChanges.filter((c) => (c.datasetId as string).startsWith("#"));
  if (indexed.length > 0) {
    const list = [...datasetsOf()];
    for (const change of indexed) {
      const index = Number((change.datasetId as string).slice(1));
      if (list[index]) list[index] = applyToDataset(list[index], change);
    }
    useDmpStore.getState().setField(dmpId, "dataset", list as never);
  }
};

/** Plans, confirms when needed, and writes. Returns false when cancelled. */
const writeOption = async (
  dmpId: string,
  itemId: string,
  optionIds: string[],
  previousOptionIds: string[],
  datasetIds: string[] | undefined,
  confirm: ConfirmWrite,
): Promise<boolean> => {
  const item = itemById(itemId);
  if (!item) return false;
  // What the writes are computed from: this plan, as the editor holds it
  // now (which open of it, which revision, which draft).
  const source = editorStamp();
  if (!source || source.dmpId !== dmpId) return false;
  const plan = planWrites({
    item,
    optionIds,
    previousOptionIds,
    draft: source.draft,
    datasetIds,
  });
  if (needsConfirm(plan) && !(await confirm(plan))) return false;
  // The dialog is async. If the person left the plan (even to come back),
  // or its draft changed while it was open, what they confirmed was
  // computed from a copy that's gone: nothing is written; they answer again.
  if (!canWrite(dmpId) || !isEditorStampCurrent(source)) return false;
  applyPlan(dmpId, plan);
  return true;
};

let loadToken = 0;
/**
 * Which opening of the checklist this is: it changes whenever the plan it
 * shows does, so p1 → p2 → p1 is a new one (F9-2). Loading the same plan
 * again isn't.
 */
let opening = 0;

export const useDccStore = create<DccState>()((set, get) => {
  /**
   * Saves an answer for the open plan. True once it's saved; if the
   * checklist moved to another plan meanwhile, it isn't shown there
   * (audit F-5).
   */
  const persist = async (answer: DccAnswer): Promise<boolean> => {
    const dmpId = get().dmpId;
    if (!dmpId) return false;
    // Whose save this is: once someone else signs in, its outcome, saved or
    // failed, isn't shown to them, even on the same plan (F9-2).
    const session = currentSession();
    const opened = opening;
    let saved: DccAnswer;
    try {
      saved = await dccApi.save(dmpId, answer);
    } catch (error) {
      if (!isCurrentSession(session)) return false;
      throw error;
    }
    if (!isCurrentSession(session)) return false;
    if (get().dmpId !== dmpId) return true;
    // Saved for p1, but p1 was left and opened again: its load stands.
    if (opening !== opened) return true;
    set((s) => ({
      answers: { ...s.answers, [saved.item_id]: saved },
      mode: dccApi.currentMode(),
    }));
    return true;
  };

  const record = (
    itemId: string,
    status: DccAnswer["status"],
    extra: Partial<DccAnswer> = {},
  ): DccAnswer => ({
    item_id: itemId,
    status,
    option_ids: [],
    answered_by: useAuthStore.getState().userId ?? "",
    answered_at: new Date().toISOString(),
    ...extra,
  });

  return {
    dmpId: null,
    mode: null,
    answers: {},
    suggestions: {},
    status: "idle",
    freshFromAnalysis: false,

    setFreshFromAnalysis: (fresh) => set({ freshFromAnalysis: fresh }),

    setSuggestions: (list) => set({ suggestions: byItem(list) }),

    load: async (dmpId) => {
      const token = ++loadToken;
      // Another plan's answers must not show while this one loads.
      if (get().dmpId !== dmpId) {
        set({ dmpId, answers: {}, suggestions: {}, mode: null });
      }
      set({ status: "loading" });
      try {
        const rec = await dccApi.load(dmpId);
        if (token !== loadToken) return;
        set({
          dmpId,
          mode: rec.mode,
          answers: byItem(rec.answers),
          suggestions: byItem(rec.suggestions),
          status: "ready",
        });
      } catch {
        if (token !== loadToken) return;
        set({ status: "error" });
      }
    },

    choose: async (itemId, optionIds, opts) => {
      const dmpId = get().dmpId;
      if (!canWrite(dmpId)) return "cancelled";
      const previous = get().answers[itemId]?.option_ids ?? [];
      const ok = await writeOption(
        dmpId,
        itemId,
        optionIds,
        previous,
        opts.datasetIds,
        opts.confirm,
      );
      if (!ok) return "cancelled";
      // The draft write stands even if saving the answer fails.
      try {
        const recorded = await persist(
          record(itemId, "answered", {
            option_ids: optionIds,
            ...(opts.datasetIds ? { dataset_ids: opts.datasetIds } : {}),
          }),
        );
        return recorded ? "saved" : "cancelled";
      } catch {
        return "error";
      }
    },

    answerOther: async (itemId, text) => {
      if (!canWrite(get().dmpId)) return;
      await persist(record(itemId, "answered", { other_text: text }));
    },

    skip: async (itemId) => {
      if (!canWrite(get().dmpId)) return;
      await persist(record(itemId, "skipped"));
    },

    confirmItem: async (itemId) => {
      if (!canWrite(get().dmpId)) return;
      await persist(record(itemId, "answered"));
    },

    clear: async (itemId) => {
      const dmpId = get().dmpId;
      if (!canWrite(dmpId)) return;
      // As for saving: someone else signed in since sees nothing of it.
      const session = currentSession();
      const opened = opening;
      try {
        await dccApi.clear(dmpId, itemId);
      } catch (error) {
        if (!isCurrentSession(session)) return;
        throw error;
      }
      if (!isCurrentSession(session)) return;
      if (get().dmpId !== dmpId) return;
      if (opening !== opened) return;
      set((s) => {
        const { [itemId]: _gone, ...rest } = s.answers;
        return { answers: rest, mode: dccApi.currentMode() };
      });
    },

    reapplyAll: async (confirm) => {
      const dmpId = get().dmpId;
      if (!canWrite(dmpId)) return false;
      for (const answer of Object.values(get().answers)) {
        if (answer.status !== "answered" || answer.option_ids.length === 0) continue;
        const ok = await writeOption(
          dmpId,
          answer.item_id,
          answer.option_ids,
          answer.option_ids,
          answer.dataset_ids,
          confirm,
        );
        if (!ok) return false;
      }
      return true;
    },
  };
});

useDccStore.subscribe((state, before) => {
  if (state.dmpId !== before.dmpId) opening += 1;
});

// One person's checklist never outlives their session in a shared tab: the
// plan and answers go, and a load still running is dropped (audit F-2).
onSessionChange(() => {
  loadToken += 1;
  useDccStore.setState({
    dmpId: null,
    mode: null,
    answers: {},
    suggestions: {},
    status: "idle",
    freshFromAnalysis: false,
  });
});
