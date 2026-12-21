import { contributorFullName } from "@/schemas/contributor";
import {
  FIELD_HELP,
  resolveFieldPath,
  type FieldTarget,
} from "@/config/field-registry";
import { ENABLED_TOOLS, toolCallSchema, type ToolCall } from "@/api/aiTools";
import type { DmpDraft } from "@/types/dmp";
import type { Task } from "@/types/task";
import { sameValue } from "@/utils/sameValue";
import { translateIn, type Locale, type MessageKey } from "@/i18n";

/**
 * What a refusal's English reason was made from, so it can be shown in
 * another language (components/dmp/chatWords.ts). Never sent or stored.
 */
export interface StaleWords {
  key: MessageKey;
  /** The field's path, for a reason that names it. */
  field?: string;
  /** What the field holds now: the value, and its English. */
  now?: { raw: unknown; shown: string };
}

export interface ChatProposal {
  id: string;
  kind: "field" | "task";
  label: string;
  section?: string;
  before: string;
  after: string;
  /** The parsed value, ready for the store action that applies it. */
  value?: unknown;
  /** The raw value when the change was suggested, to detect drift on accept. */
  beforeValue?: unknown;
  path?: string;
  datasetId?: string;
  datasetField?: string;
  preservationField?: string;
  /** The output the field is in: its title, if any, and its place then. */
  output?: { title?: string; number: number };
  task?: {
    title: string;
    details?: string;
    lifecycle_stage: Task["lifecycle_stage"];
    priority: Task["priority"];
  };
  /**
   * The field is the researcher's call, not the assistant's. Accepting is
   * their confirmation — it is never applied on their behalf.
   */
  needsHumanConfirm: boolean;
  status: "pending" | "accepted" | "rejected" | "stale";
  /**
   * Why accepting was refused, when the plan moved on underneath it. In
   * English whatever the language: it goes to the server as it is.
   */
  staleReason?: string;
  stale?: StaleWords;
}

export interface ChatRejection {
  label: string;
  reason: string;
}

export interface ToolRun {
  answers: string[];
  proposals: ChatProposal[];
  rejections: ChatRejection[];
}

export interface ToolContext {
  draft: DmpDraft;
  /** What the AI has already done to this plan, newest last. */
  activity?: { summary: string; token_count: number }[];
  /** Tasks only exist once the committee has approved the plan. */
  planActive: boolean;
  unmet: string[];
}

const makeId = () => Math.random().toString(36).substring(2, 10);

const show = (value: unknown): string => {
  if (value === undefined || value === null || value === "") return "Not set";
  if (value instanceof Date) return value.toLocaleDateString();
  if (Array.isArray(value)) return value.length ? value.join(", ") : "Not set";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
};

/** The output a field is in, by its title and place, to name it by. */
const outputOf = (target: FieldTarget, draft: DmpDraft) => {
  const place = /^dataset\[(\d+)\]\./.exec(target.path);
  if (!place) return undefined;
  const index = Number(place[1]);
  return { title: draft.dataset?.[index]?.title, number: index + 1 };
};

const fieldHelp = (target: FieldTarget) =>
  FIELD_HELP[target.datasetField ?? target.path] ??
  FIELD_HELP[target.path] ??
  "No description recorded for this field yet.";

const summarise = (ctx: ToolContext): string => {
  const { draft } = ctx;
  const outputs = draft.dataset ?? [];
  const people = draft.contributor ?? [];

  return [
    `${draft.title?.trim() || "This plan"}: ${outputs.length} research output${outputs.length === 1 ? "" : "s"}, ${people.length} contributor${people.length === 1 ? "" : "s"}.`,
    people.length
      ? `Contact: ${contributorFullName(people.find((p) => p.is_contact) ?? people[0]) || "not set"}.`
      : "No contributors yet.",
    ctx.unmet.length
      ? `Still needed before you submit: ${ctx.unmet.slice(0, 4).join("; ")}${ctx.unmet.length > 4 ? "…" : ""}.`
      : "Nothing is left open on the submission checklist.",
  ].join("\n");
};

/**
 * What the submission checklist still has open, as advice. It reads the
 * same checklist the form shows and never more than that: it can't tell
 * whether the plan is good enough, and it must never sound as if it can.
 * The committee decides; the AI is never a gate.
 */
const readiness = (ctx: ToolContext): string => {
  const SHOWN = 8;
  if (ctx.unmet.length === 0)
    return "Nothing is left open on the submission checklist. That only means the required fields are filled in. Whether the plan is right is for your committee to decide when they review it.";
  const listed = ctx.unmet.slice(0, SHOWN).map((item) => `• ${item}`);
  const more = ctx.unmet.length - SHOWN;
  return [
    `Still needed before you submit, from the checklist (${ctx.unmet.length}):`,
    ...listed,
    ...(more > 0
      ? [`…and ${more} more in the checklist beside the form.`]
      : []),
    "This is the checklist, not a review. Your committee decides on the plan.",
  ].join("\n");
};

/**
 * Runs one tool call. Every guard lives here rather than in the model's
 * instructions: an unknown tool, a disabled one, a path that isn't a field, a
 * locked field, or a value the schema rejects all stop at this boundary.
 */
export const runToolCall = (call: unknown, ctx: ToolContext): ToolRun => {
  const empty: ToolRun = { answers: [], proposals: [], rejections: [] };

  const parsed = toolCallSchema.safeParse(call);
  if (!parsed.success) {
    return {
      ...empty,
      rejections: [
        {
          label: "Unrecognised request",
          reason: "That isn't a tool I can run.",
        },
      ],
    };
  }

  const tool: ToolCall = parsed.data;
  if (!ENABLED_TOOLS[tool.tool]) {
    return {
      ...empty,
      rejections: [
        {
          label: tool.tool,
          reason: "I can't do that yet. Please make that change in the form.",
        },
      ],
    };
  }

  switch (tool.tool) {
    case "recentAiActivity": {
      const activity = ctx.activity ?? [];
      if (activity.length === 0) {
        return {
          ...empty,
          answers: ["I haven't done anything to this plan yet."],
        };
      }

      const spent = activity.reduce((sum, a) => sum + a.token_count, 0);
      return {
        ...empty,
        answers: [
          [
            `Here's what I've done on this plan (${spent.toLocaleString()} tokens in total):`,
            ...activity.slice(-6).map((a) => `• ${a.summary}`),
          ].join("\n"),
        ],
      };
    }

    case "summarizeDmp":
      return { ...empty, answers: [summarise(ctx)] };

    case "checkReadiness":
      return { ...empty, answers: [readiness(ctx)] };

    // Rewrites are drafted by the server; this check only ever receives the
    // field changes they produce.
    case "proposeRewrite":
      return {
        ...empty,
        rejections: [
          { label: tool.path, reason: "Nothing was drafted for this rewrite." },
        ],
      };

    case "queryDmp": {
      const target = resolveFieldPath(ctx.draft, tool.path);
      if ("error" in target)
        return {
          ...empty,
          rejections: [{ label: tool.path, reason: target.error }],
        };
      return {
        ...empty,
        answers: [
          `${target.label} is currently: ${show(target.read(ctx.draft))}`,
        ],
      };
    }

    case "explainField": {
      const probe = tool.path.includes("[")
        ? tool.path
        : `dataset[0].${tool.path}`;
      const target = resolveFieldPath(ctx.draft, tool.path);
      const fallback = resolveFieldPath(ctx.draft, probe);
      const found = "error" in target ? fallback : target;
      if ("error" in found)
        return {
          ...empty,
          rejections: [{ label: tool.path, reason: found.error }],
        };

      return {
        ...empty,
        answers: [
          `${found.label}: ${fieldHelp(found)}${
            found.policy.permission === "locked"
              ? " This field is locked, so it can't be changed here."
              : found.policy.noAiAssist
                ? " Only you write this one. I don't draft or reword it."
                : found.policy.permission === "human"
                  ? " This one is yours to decide; I can suggest, never set it."
                  : ""
          }`,
        ],
      };
    }

    case "proposeFieldChange": {
      const target = resolveFieldPath(ctx.draft, tool.path);
      if ("error" in target)
        return {
          ...empty,
          rejections: [{ label: tool.path, reason: target.error }],
        };

      // 1. Policy. A locked field is refused outright, whatever was asked.
      if (target.policy.permission === "locked") {
        return {
          ...empty,
          rejections: [
            {
              label: target.label,
              reason: target.policy.editableBeforeApproval
                ? "This field is locked, so I can't change it. You can edit it yourself in the form; after approval, a change to it goes back for sign-off."
                : "This field is locked by policy, so I can't propose a change to it.",
            },
          ],
        };
      }

      // Some text has to come from people, not from a model, even as a
      // suggestion.
      if (target.policy.noAiAssist) {
        return {
          ...empty,
          rejections: [
            {
              label: target.label,
              reason:
                "Only you write this field, so I won't suggest text for it.",
            },
          ],
        };
      }

      // 2. Schema. A value that doesn't fit never reaches the diff.
      const check = target.validator.safeParse(tool.value);
      if (!check.success) {
        return {
          ...empty,
          rejections: [
            {
              label: target.label,
              reason: `That value doesn't fit this field: ${check.error.issues[0]?.message ?? "invalid"}.`,
            },
          ],
        };
      }

      return {
        ...empty,
        proposals: [
          {
            id: makeId(),
            kind: "field",
            label: target.label,
            section: target.section,
            before: show(target.read(ctx.draft)),
            after: show(check.data),
            value: check.data,
            beforeValue: target.read(ctx.draft),
            path: target.path,
            datasetId: target.datasetId,
            datasetField: target.datasetField,
            preservationField: target.preservationField,
            output: outputOf(target, ctx.draft),
            needsHumanConfirm: target.policy.permission === "human",
            status: "pending",
          },
        ],
      };
    }

    case "proposeAddTask": {
      // Tasks exist to execute an approved plan; proposing them earlier would
      // invent work against something the committee hasn't agreed to.
      if (!ctx.planActive) {
        return {
          ...empty,
          rejections: [
            {
              label: tool.title,
              reason:
                "Tasks are created once the committee approves the plan, so I can't add one before that.",
            },
          ],
        };
      }

      return {
        ...empty,
        proposals: [
          {
            id: makeId(),
            kind: "task",
            label: "New task",
            before: "None",
            after: tool.title,
            task: {
              title: tool.title,
              details: tool.details,
              lifecycle_stage: tool.lifecycle_stage ?? "process",
              priority: tool.priority ?? "medium",
            },
            needsHumanConfirm: false,
            status: "pending",
          },
        ],
      };
    }

    case "proposeUpdateTask":
      return {
        ...empty,
        rejections: [
          {
            label: "Update task",
            reason:
              "I can only suggest new tasks for now; editing one is done on the task itself.",
          },
        ],
      };

    default:
      return empty;
  }
};

export interface GuardResult {
  ok: boolean;
  /** In English, whatever the language: it goes to the server. */
  reason?: string;
  stale?: StaleWords;
}

/**
 * Checked again the moment a person accepts, not just when the suggestion was
 * drafted. The whole point of proposing rather than committing is that work
 * isn't overwritten silently — so if the field moved since, or policy now
 * refuses it, accepting stops here and says why.
 */
/**
 * Where a proposal's field is in this draft. An output's field is found by
 * the output's id, as applying it is: the list may have been reordered since
 * it was suggested, and its old position would point at another output.
 * Null when that output is gone.
 */
const currentPath = (proposal: ChatProposal, draft: DmpDraft) => {
  if (!proposal.datasetId || !proposal.datasetField) return proposal.path;
  const index = (draft.dataset ?? []).findIndex(
    (d) => d.dataset_id === proposal.datasetId,
  );
  return index < 0 ? null : `dataset[${index}].${proposal.datasetField}`;
};

/**
 * How a turn's suggestions were settled, e.g. "1 accepted · 1 dismissed".
 * Null while any still waits: the AI's own words ("nothing is applied until
 * you accept it") describe the moment they were written, and this is what
 * happened after. The record itself is never rewritten.
 */
export const describeOutcome = (
  proposals: ChatProposal[] = [],
  locale: Locale = "en",
) => {
  if (proposals.length === 0 || proposals.some((p) => p.status === "pending"))
    return null;
  const count = (status: ChatProposal["status"]) =>
    proposals.filter((p) => p.status === status).length;
  return (["accepted", "rejected", "stale"] as const)
    .filter((status) => count(status) > 0)
    .map((status) =>
      translateIn(locale, `chat.outcome.${status}`, { count: count(status) }),
    )
    .join(" · ");
};

/** Refused: the English reason, and what it was made from. */
const refused = (stale: StaleWords): GuardResult => ({
  ok: false,
  reason: translateIn("en", stale.key, {
    ...(stale.field === undefined ? {} : { field: stale.field }),
    ...(stale.now ? { value: stale.now.shown } : {}),
  }),
  stale,
});

/** Refused because the plan isn't the one open in the editor. */
export const notOpen = (): GuardResult =>
  refused({ key: "proposal.stale.notOpen" });

export const guardBeforeApply = (
  proposal: ChatProposal,
  ctx: ToolContext,
): GuardResult => {
  if (proposal.kind === "task")
    return ctx.planActive
      ? { ok: true }
      : refused({ key: "proposal.stale.notApproved" });

  if (!proposal.path) return refused({ key: "proposal.stale.nothing" });

  const path = currentPath(proposal, ctx.draft);
  if (!path) return refused({ key: "proposal.stale.outputGone" });

  const target = resolveFieldPath(ctx.draft, path);
  // The output is there (above), so it's the field that isn't one.
  if ("error" in target)
    return {
      ...refused(
        proposal.datasetId && proposal.datasetField
          ? {
              key: "proposal.stale.notInOutput",
              field: proposal.datasetField,
            }
          : { key: "proposal.stale.notInPlan", field: path.trim() },
      ),
      reason: target.error,
    };

  if (target.policy.permission === "locked")
    return refused({ key: "proposal.stale.locked" });

  const current = target.read(ctx.draft);
  if (!sameValue(current, proposal.beforeValue))
    return refused({
      key: "proposal.stale.changed",
      now: { raw: current, shown: show(current) },
    });

  const check = target.validator.safeParse(proposal.value);
  return check.success
    ? { ok: true }
    : refused({ key: "proposal.stale.invalid" });
};

/**
 * Suggestions are drafted against the plan as it was when the request went
 * out. Any field that moved while the model was working is flagged before the
 * person sees it — shown as stale, like a refused accept, never quietly
 * offered as if it still applied.
 */
export const flagDrift = (
  proposals: ChatProposal[],
  draft: DmpDraft | undefined,
): ChatProposal[] =>
  draft
    ? proposals.map((proposal) => {
        if (proposal.status !== "pending" || !proposal.path) return proposal;
        const path = currentPath(proposal, draft);
        if (!path) return proposal;
        const target = resolveFieldPath(draft, path);
        if ("error" in target) return proposal;
        const current = target.read(draft);
        return sameValue(current, proposal.beforeValue)
          ? proposal
          : {
              ...proposal,
              status: "stale" as const,
              staleReason: `This changed while I was writing and now reads "${show(current)}". Ask again if you still want the change.`,
            };
      })
    : proposals;
