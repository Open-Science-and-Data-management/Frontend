import { create } from "zustand";
import {
  getLocale,
  messages,
  translate as tr,
  type MessageKey,
} from "@/i18n";
import {
  describeHeld,
  prune,
  refusedPart,
  withoutRefused,
  type HeldItem,
  type Refusals,
} from "@/store/heldBack";
import { DEFAULT_LANGUAGE, toLanguageCode } from "@/schemas/shared/language";
import { persist } from "zustand/middleware";
import { jsonStorage, storageKey } from "@/store/persist";
import type { DmpDraft } from "@/types/dmp";
import type { Dataset } from "@/types/dataset";
import type { Contributor, Cost } from "@/types/contributor";
import { contributorFromUser } from "@/schemas/contributor";
import { useAuthStore } from "@/store/authStore";
import type { z } from "zod";
import type { DmpStatus as DmpStatusEnum } from "@/schemas/shared";
import { EditType, VersionStatus } from "@/schemas/shared";
import type { PlanMode } from "@/types/project";
import type { Coverage, RegenerateDirection } from "@/api/aiApi";
import type { ProvenanceMap } from "@/api/aiContract";
import {
  dmpsApi,
  readDraft,
  type DraftConflict,
  type ServerDmp,
  type ServerVersion,
} from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { errorText } from "@/api/errorText";
import { analyzeProposalStream, runAiAction } from "@/api/aiStream";
import { readProposalAnalysis } from "@/api/proposalAnalysis";
import { useProposalAnalysisStore } from "@/store/proposalAnalysisStore";
import { useToastStore } from "@/store/toastStore";
import { useAiThread } from "@/store/aiThread";
import { reportAiError, syncQuota } from "@/store/aiErrors";
import { AnalyzeProposalError, markRetryUnsafe } from "@/store/aiFailures";
import { sameValue } from "@/utils/sameValue";
import {
  merge3,
  merge3Detailed,
  pathKey,
  setAtPath,
  valueAtPath,
  type MergeConflict,
  type PathSegment,
} from "@/utils/merge3";
import {
  isWordingOnly,
  regenerateMode,
  dmpFieldPolicy,
  datasetFieldPolicy,
  type FieldPolicy,
} from "@/config/field-policy";
import { getDomainProfile } from "@/schemas/dataset/domain-profiles";
import { diffPlans, type FieldChange } from "@/config/plan-diff";
import {
  currentSession,
  getSessionUserId,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";

/**
 * Plans, backed by the server (`/dmps`). The backend owns every decision and
 * every stored fact: drafts and their revision counter, versions, minor
 * edits, revisions, approvals, archiving, tasks created on approval, and the
 * notifications that go with them.
 *
 * The store keeps:
 * - `dmps`: the library, as the server last listed it;
 * - the open plan: its working `draft`, edited locally and autosaved whole
 *   (`PUT /dmps/:id/draft`) with its `draft_revision`, so two tabs can't
 *   overwrite each other. A `409 draft_conflict` is rebased: the server's
 *   draft is taken and only the fields changed here since the last save are
 *   applied on top.
 * Every workflow action saves pending edits first, calls the backend, then
 * reloads the plan from it.
 */

type DmpStatus = z.infer<typeof DmpStatusEnum>;

export interface BatchTarget {
  id: string;
  scope: "dmp" | "dataset";
  datasetId?: string;
  /** A free-text field the AI owns the wording of (`regenerateMode` "rewrite"). */
  key: string;
  label: string;
  group: string;
  value: string;
}

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10);

/** Who decided a version, as it stood when they decided it. */
export interface Approver {
  user_id?: string;
  name: string;
  position: string;
  mbox?: string;
}

/**
 * A numbered version as the server reports it. `snapshot` is the content the
 * server shares with the client (`review_snapshot`): the pending version's
 * when one waits, otherwise the version in force's. A version the server
 * doesn't share content for has an empty snapshot.
 */
export interface PlanVersion {
  number: number;
  status: z.infer<typeof VersionStatus>;
  edit_type: z.infer<typeof EditType>;
  changes: FieldChange[];
  snapshot: DmpDraft;
  created_at: Date;
  decided_at?: Date;
  decided_by?: string;
  approver?: Approver;
  note?: string;
  minor_edits: {
    at: Date;
    by: string;
    changes: FieldChange[];
    restored_from?: number;
    during_pending?: number;
  }[];
  restored_from?: number;
  based_on?: { number: number; snapshot: DmpDraft };
  carried_minor_edits?: FieldChange[];
  dropped_minor_edits?: FieldChange[];
}

export type ArchiveResult = { ok: true } | { ok: false; reason: string };

export interface DmpRecord {
  dmp_id: string;
  project_id?: string;
  title: string;
  description: string;
  language?: string;
  status: DmpStatus;
  created_at: Date;
  updated_at: Date;
  /** Unknown until the plan's content has been fetched: lists don't send it. */
  dataset_count?: number;
  contributor_count?: number;
  /** True once the plan has tasks (the server creates them on approval). */
  tasks_generated: boolean;
  /** The author's working draft; reviewers get the content under review. */
  draft: DmpDraft;
  /** The content under review: pending, else in force, else the draft. */
  review_snapshot?: DmpDraft;
  provenance?: ProvenanceMap;
  versions: PlanVersion[];
  active_version?: number;
  archived_at?: Date;
  plan_mode?: PlanMode;
  researcher?: { user_id: string; name: string };
  draft_revision?: number;
  readiness?: ServerDmp["readiness"];
}

const date = (value: string | null | undefined) =>
  value ? new Date(value) : undefined;

const toVersion = (
  v: ServerVersion,
  plan: ServerDmp,
  shared: DmpDraft,
): PlanVersion => {
  const hasPending = (plan.versions ?? []).some((x) => x.status === "pending");
  // The server shares one snapshot: the pending version's, else the one in
  // force. Other versions' content isn't sent.
  const isShared =
    v.status === "pending" || (!hasPending && v.number === plan.active_version);
  return {
    number: v.number,
    status: v.status,
    edit_type: v.edit_type ?? "major",
    changes: (v.changes ?? []) as FieldChange[],
    snapshot: isShared ? shared : {},
    created_at: new Date(v.created_at),
    decided_at: date(v.decided_at),
    decided_by: v.decided_by ?? undefined,
    approver: v.approver?.name
      ? {
          name: v.approver.name,
          position: v.approver.position ?? "",
          mbox: v.approver.mbox,
        }
      : undefined,
    note: v.note ?? undefined,
    minor_edits: (v.minor_edits ?? []) as PlanVersion["minor_edits"],
    carried_minor_edits: v.carried_minor_edits as FieldChange[] | undefined,
    dropped_minor_edits: v.dropped_minor_edits as FieldChange[] | undefined,
  };
};

/** A server plan as the app's record. */
export const toRecord = (
  plan: ServerDmp,
  tasksGenerated = false,
): DmpRecord => {
  const shared = readDraft(plan.review_snapshot);
  const draft = plan.draft ? readDraft(plan.draft) : shared;
  return {
    dmp_id: plan.dmp_id,
    project_id: plan.project_id ?? undefined,
    title: plan.title || "Untitled DMP",
    description: plan.description ?? "",
    language: toLanguageCode(plan.language) ?? plan.language,
    status: plan.status,
    created_at: new Date(plan.created_at),
    updated_at: new Date(plan.updated_at),
    archived_at: date(plan.archived_at),
    plan_mode: plan.plan_mode ?? undefined,
    active_version: plan.active_version ?? undefined,
    researcher: plan.researcher,
    draft,
    review_snapshot: shared,
    draft_revision: plan.draft_revision,
    readiness: plan.readiness,
    versions: (plan.versions ?? [])
      .map((v) => toVersion(v, plan, shared))
      .sort((a, b) => a.number - b.number),
    ...(plan.draft || plan.review_snapshot
      ? {
          dataset_count: (draft.dataset ?? shared.dataset ?? []).length,
          contributor_count: (draft.contributor ?? shared.contributor ?? [])
            .length,
        }
      : {}),
    tasks_generated: tasksGenerated,
  };
};

/** True once the editor holds something worth listing. */
export const draftHasContent = (draft: DmpDraft) =>
  Boolean(
    draft.title ||
    draft.description ||
    draft.dataset?.length ||
    draft.contributor?.length,
  );

/**
 * The library as list screens see it: the plan open in the editor shows its
 * live draft over its record.
 */
export const buildDmpList = (state: {
  dmps: DmpRecord[];
  draft: DmpDraft;
  status: DmpStatus;
  openDmpId: string | null;
  draftCreatedAt: Date;
  draftUpdatedAt: Date;
  tasksGenerated: boolean;
  includeArchived?: boolean;
}): DmpRecord[] => {
  const list = state.dmps.map((record) =>
    record.dmp_id === state.openDmpId && draftHasContent(state.draft)
      ? {
          ...record,
          title: state.draft.title?.trim() || record.title,
          description: state.draft.description?.trim() ?? record.description,
          dataset_count: state.draft.dataset?.length ?? 0,
          contributor_count: state.draft.contributor?.length ?? 0,
          draft: state.draft,
        }
      : record,
  );
  return state.includeArchived ? list : list.filter((d) => !d.archived_at);
};

/**
 * The research outputs of the version in force: what tasks are drafted from.
 * Empty when nothing is in force, or when the server doesn't share that
 * version's content (a revision is waiting).
 */
export const outputsInForce = (record?: DmpRecord): Dataset[] =>
  record?.versions.find((v) => v.number === record.active_version)?.snapshot
    .dataset ?? [];

export const createEmptyDataset = (type: Dataset["type"]): Dataset => {
  const base = {
    dataset_id: makeId(),
    title: "",
    status: "planned" as const,
    access: "shared" as const,
    personal_data: "no" as const,
    sensitive_data: "no" as const,
    protection_level: "",
    security_classification_level: "",
    keyword: [],
    domain: "generic" as const,
    domain_metadata: {},
    preservation: { doi_requested: false },
    distribution: [],
  };
  switch (type) {
    case "raw":
      return { ...base, type: "raw", schema_fields: [] };
    case "software":
      return { ...base, type: "software" };
    case "publication":
      return { ...base, type: "publication" };
    case "other":
      return { ...base, type: "other" };
  }
};

const createEmptyContributor = (): Contributor => ({
  contributor_id: makeId(),
  name: "",
  role: "",
  email: "",
  is_contact: false,
});

const createEmptyCost = (): Cost => ({
  cost_id: makeId(),
  title: "",
  value: 0,
  currency_code: "THB",
});

const batchLabel = (key: string) =>
  key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** A plan field, or a field of one research output (by id, not position). */
export type RegenerateTarget =
  | keyof DmpDraft
  | { datasetId: string; field: keyof Dataset | "preservation.statement" };

/** The key a field's regeneration goes by, so it can show it's busy. */
/** Whether the AI is rewriting `flag` of `dmpId` right now. */
export const isRegenerating = (
  regenerating: DmpDraftState["regenerating"],
  dmpId: string | null,
  flag: string,
) => (dmpId ? regenerating[dmpId]?.[flag] === true : false);

export const regenerateFlag = (target: RegenerateTarget) =>
  typeof target === "string"
    ? target
    : `dataset:${target.datasetId}:${String(target.field)}`;

const fieldOf = (draft: DmpDraft, target: RegenerateTarget) => {
  if (typeof target === "string")
    return {
      policy: dmpFieldPolicy[target],
      value: draft[target],
      path: target as string,
    };
  const index = (draft.dataset ?? []).findIndex(
    (d) => d.dataset_id === target.datasetId,
  );
  const dataset = (draft.dataset ?? [])[index];
  return {
    policy: datasetFieldPolicy[target.field],
    value:
      target.field === "preservation.statement"
        ? dataset?.preservation?.statement
        : dataset?.[target.field as keyof Dataset],
    path: index < 0 ? null : `dataset[${index}].${target.field}`,
  };
};

const withoutProvenance = (
  provenance: ProvenanceMap | null,
  paths: string[],
): ProvenanceMap | null => {
  if (!provenance || !paths.some((p) => p in provenance)) return provenance;
  const rest = { ...provenance };
  paths.forEach((p) => delete rest[p]);
  return rest;
};

/** Says what went wrong, in the person's terms, and returns false. */
const fail = (title: string, err: unknown) => {
  useToastStore.getState().toast({
    title,
    description:
      err instanceof ApiError || err instanceof Error
        ? err.message
        : "Please try again.",
    variant: "destructive",
  });
  return false;
};

/**
 * `fail` with the title as a message ({ key }) and the reason through
 * `errorText`, so both read in the chosen language where the app has words
 * for them; the server's own reason is kept as it gave it.
 */
const failWith = (title: MessageKey, err: unknown) => {
  useToastStore.getState().toast({
    title: { key: title },
    description: errorText(err).message,
    variant: "destructive",
  });
  return false;
};

interface DmpDraftState {
  draft: DmpDraft;
  /**
   * Fields being rewritten by the AI, by plan, then by `regenerateFlag`:
   * a run for one plan never shows on another (F5 layer 2).
   */
  regenerating: Record<string, Record<string, true>>;
  coverage: Coverage | null;
  provenance: ProvenanceMap | null;
  status: DmpStatus;
  tasksGenerated: boolean;

  /** The library as the server last listed it. */
  dmps: DmpRecord[];
  /** Whether the library has been loaded from the server this session. */
  libraryStatus: "idle" | "loading" | "ready" | "error";
  /**
   * The plan whose editor state the fields above hold, in this tab (F5).
   * Never persisted: a reload or another tab starts with none, and opens a
   * plan from its URL. Every editor action works on this plan only.
   */
  openDmpId: string | null;
  /**
   * The plan last opened in this browser, for Home's "continue" and old
   * plan URLs. Persisted. Never a fallback for a change to a plan.
   */
  lastActiveDmpId: string | null;
  /** The open plan is being fetched. */
  opening: boolean;
  /**
   * Why the plan a screen asked for couldn't be opened (F5). The server
   * answers 404 both for a plan that doesn't exist and for one that isn't
   * the researcher's (it never says which), and 403 for a role with no
   * access to plans.
   */
  openError: { dmpId: string; kind: "not_found" | "forbidden" | "failed" } | null;
  draftCreatedAt: Date;
  draftUpdatedAt: Date;
  /** The server's revision of the open draft (optimistic concurrency). */
  draftRevision: number;
  /** Autosave state of the open draft. */
  saveState: "saved" | "saving" | "unsaved" | "error";
  /** Parts the server wouldn't store yet; saved once they're fixed. */
  heldBack: HeldItem[];
  /** The open plan's clashes with another session's save, if any (F8). */
  conflict: DraftConflictView | null;
  restoredFrom: number | null;

  /** `GET /dmps` (and archived ones), into `dmps`. */
  loadLibrary: () => Promise<void>;
  /** Re-reads one plan from the server into the library (and editor). */
  refreshDmp: (id: string) => Promise<DmpRecord | undefined>;
  /** Opens a plan in the editor: the cached record now, the server's next. */
  openDmp: (id: string) => DmpRecord | undefined;
  /**
   * Lets go of the open plan without touching it on the server, e.g. one
   * found archived. Only when nothing in it is unsaved; true if released.
   */
  releasePlan: (id: string) => boolean;
  /**
   * Saves the plan's pending edits now. False, and nothing saved, unless
   * `dmpId` is the plan open in the editor (F5 layer 2).
   */
  flushDraft: (dmpId: string | null) => Promise<boolean>;
  /** Saves every plan with edits, open or not. False if any are left. */
  flushAll: () => Promise<boolean>;
  /** Drops every unsaved edit, e.g. when signing out anyway. */
  abandonUnsaved: () => void;
  /**
   * Picks a side for one clash of `dmpId` (null: undecided again). Ignored
   * unless `dmpId` is the open plan and the clash is still there.
   */
  chooseConflict: (dmpId: string, key: string, choice: ConflictChoice | null) => void;
  /** Picks the same side for every clash of `dmpId`. */
  chooseAllConflicts: (dmpId: string, choice: ConflictChoice) => void;
  /**
   * Applies the picks and saves. Refused, changing nothing, unless every
   * clash has a pick ("unresolved") and `revision` is still the one they
   * were made against ("stale"). "conflict": the server moved on again and
   * there's something new to decide.
   */
  applyConflicts: (
    dmpId: string,
    revision: number,
  ) => Promise<"applied" | "unresolved" | "stale" | "conflict" | "failed" | "none">;
  unarchiveDmp: (id: string) => Promise<boolean>;

  activeVersion: () => PlanVersion | undefined;
  pendingVersion: () => PlanVersion | undefined;
  /** What the open draft changes, against the content the server shares. */
  pendingChanges: () => FieldChange[];
  // Workflow actions on a plan. Each refuses (false, nothing sent) unless
  // `dmpId` is the plan open in the editor.
  saveMinorEdits: (dmpId: string | null) => Promise<boolean>;
  submitRevision: (dmpId: string | null) => Promise<boolean>;
  restoreVersion: (dmpId: string | null, number: number) => Promise<boolean>;
  submitForApproval: (dmpId: string | null) => Promise<boolean>;
  /** Committee and chief: decide the version of `dmpId` that's waiting. */
  approveDmp: (
    dmpId: string,
    approver: Approver,
    note?: string,
  ) => Promise<boolean>;
  returnDmp: (
    dmpId: string,
    approver: Approver,
    note: string,
  ) => Promise<boolean>;
  finalize: (dmpId: string | null) => Promise<boolean>;
  /**
   * Marks the plan the tasks were generated for. Any plan, open or not: the
   * tasks belong to it wherever the person is now. Library state only, not
   * the plan's content.
   */
  markTasksGenerated: (dmpId: string) => void;

  // Editor actions. Each takes the plan it's for, and is ignored unless
  // that plan is the one open in the editor (F5 layer 2): a callback from a
  // screen, dialog or store working on another plan changes nothing.
  setField: <K extends keyof DmpDraft>(
    dmpId: string | null,
    key: K,
    value: DmpDraft[K],
  ) => void;
  addContributor: (dmpId: string | null) => void;
  /**
   * Adds the signed-in person from their own profile, linked to their account.
   * False (and nothing added) when nobody is signed in or they're already in
   * the plan: one account, one contributor.
   */
  addContributorFromProfile: (dmpId: string | null) => boolean;
  updateContributor: (
    dmpId: string | null,
    id: string,
    patch: Partial<Contributor>,
  ) => void;
  removeContributor: (dmpId: string | null, id: string) => void;
  setPrimaryContact: (dmpId: string | null, id: string) => void;
  addCost: (dmpId: string | null) => void;
  updateCost: (dmpId: string | null, id: string, patch: Partial<Cost>) => void;
  removeCost: (dmpId: string | null, id: string) => void;
  addDataset: (dmpId: string | null, type: Dataset["type"]) => void;
  updateDataset: (
    dmpId: string | null,
    id: string,
    patch: Partial<Dataset>,
  ) => void;
  /** False once an output has been dropped from the version in force. */
  datasetExists: (dmpId: string, datasetId: string) => boolean;
  removeDataset: (dmpId: string | null, id: string) => void;
  changeDatasetType: (
    dmpId: string | null,
    id: string,
    type: Dataset["type"],
  ) => void;
  changeDatasetDomain: (
    dmpId: string | null,
    id: string,
    domain: Dataset["domain"],
  ) => void;

  /** A plan's working copy by thread scope — the open one, or its record. */
  draftFor: (scope: string) => DmpDraft | undefined;
  /**
   * `POST /ai/analyze-proposal` on an uploaded proposal. The server creates
   * the plan only if the analysis succeeds; it's then opened.
   */
  analyzeProposal: (input: {
    projectId: string;
    fileId: string;
    direction?: string;
    /** Redraft this plan in place. */
    replace?: string;
    signal?: AbortSignal;
  }) => Promise<{ coverage: Coverage; dmpId: string; opened: boolean }>;
  /** `POST /dmps`, then opens the new plan. */
  startManual: (projectId?: string) => Promise<string | undefined>;
  /** AI rewrite of one free-text field, kept as a suggestion to accept. */
  regenerateField: (
    dmpId: string | null,
    target: RegenerateTarget,
    label: string,
    direction: RegenerateDirection,
  ) => Promise<void>;
  eligibleBatchTargets: () => BatchTarget[];
  /**
   * Leaves the editor. A submitted plan only loses unsubmitted edits; one
   * never submitted is archived. Nothing is deleted.
   */
  closeDraft: (
    dmpId: string | null,
  ) => Promise<"discarded" | "kept" | "archived">;
}

const emptyDraft: DmpDraft = {};

// ── Autosave ──────────────────────────────────────────────────────────────

const SAVE_DELAY_MS = 800;

/**
 * Autosave bookkeeping for one plan. Every save, timer and server answer is
 * tied to the plan it started for, never to "whichever plan is open when it
 * finishes" (audit F1, F22).
 */
// --- Conflicts with another session's save (F8) ---------------------------
// Both this tab and another (tab, device) changed the same part of the
// plan. The person picks a side per part; until they apply their picks the
// plan isn't saved, so neither value is written over. Bound to the plan
// (the session is per plan) and to the server revision it was found
// against: a newer server copy re-checks every part.

export type ConflictChoice = "mine" | "theirs";

export interface DraftConflictItem {
  /** `pathKey(path)`: stable, e.g. `dataset[ds-1].access`. */
  key: string;
  path: PathSegment[];
  /** Before either side changed it. Kept from the first time it clashed. */
  base: unknown;
  /** This side's value when the clash was found; `undefined` = removed. */
  mine: unknown;
  /** The other session's value, as the server has it. */
  theirs: unknown;
  choice?: ConflictChoice;
}

export interface DraftConflictView {
  dmpId: string;
  /** The server revision the clash was found against; applying checks it. */
  revision: number;
  items: DraftConflictItem[];
}

interface PendingConflict {
  revision: number;
  /** The base of the first clash, for keeping edits across a lost session. */
  base: DmpDraft;
  theirs: DmpDraft;
  items: Map<string, DraftConflictItem>;
}

/**
 * This side's value of a clash, now: what the editor holds there, except
 * for an item this side deleted (the editor keeps the other side's edited
 * copy while the person decides, so nothing is lost).
 */
export const conflictMine = (item: DraftConflictItem, draft: DmpDraft) =>
  item.mine === undefined && typeof item.path[item.path.length - 1] !== "string"
    ? undefined
    : valueAtPath(draft, item.path);

/**
 * Read through a function: a check of `session.conflict` early in an async
 * save would otherwise be taken to hold after its awaits, which it needn't.
 */
const hasConflict = (session: EditorSession) => session.conflict !== undefined;

/** What kept edits are rebased from: the first clash's base, if any. */
const stashBase = (session: EditorSession) =>
  session.conflict?.base ?? session.lastSaved;

const conflictView = (session: EditorSession): DraftConflictView | null =>
  session.conflict
    ? {
        dmpId: session.dmpId,
        revision: session.conflict.revision,
        items: [...session.conflict.items.values()].map((item) => ({ ...item })),
      }
    : null;

/**
 * Records the clashes of one merge. A part that clashes again keeps its
 * first base but takes the server's new value, and loses any choice made
 * against the old one; a part the server has since changed without a new
 * clash is settled and dropped.
 */
const noteConflicts = (
  session: EditorSession,
  found: MergeConflict[],
  base: DmpDraft,
  theirs: DmpDraft,
  revision: number,
) => {
  const prior = session.conflict;
  if (!prior && found.length === 0) return;
  const items = new Map<string, DraftConflictItem>();
  prior?.items.forEach((item, key) => {
    if (sameValue(valueAtPath(theirs, item.path), item.theirs)) items.set(key, item);
  });
  found.forEach((conflict) => {
    const key = pathKey(conflict.path);
    const old = prior?.items.get(key);
    items.set(key, {
      key,
      path: conflict.path,
      base: old ? old.base : conflict.base,
      mine: conflict.mine,
      theirs: conflict.theirs,
      choice: old && sameValue(old.theirs, conflict.theirs) ? old.choice : undefined,
    });
  });
  session.conflict =
    items.size > 0
      ? { revision, base: prior?.base ?? base, theirs, items }
      : undefined;
};

interface EditorSession {
  dmpId: string;
  /** The pending debounced save. */
  timer: ReturnType<typeof setTimeout> | null;
  /** The tail of this plan's saves: each runs after the one before. */
  queue: Promise<unknown>;
  /** Saves queued or running. */
  busy: number;
  /** The draft as the server last confirmed it: the base for rebasing. */
  lastSaved: DmpDraft;
  /** What the server refused in this plan's draft. */
  refused: Refusals;
  /**
   * While the AI redrafts the plan: the draft as it stood when the run
   * started. Everything typed since is the person's, and goes on top of the
   * AI's draft (F20).
   */
  base?: DmpDraft;
  /**
   * The plan's editor state while another plan is open, kept until it's
   * open again so no edit or revision is lost in between.
   */
  parked?: { draft: DmpDraft; revision: number; dirty: boolean };
  /** Clashes with another session's save, waiting on the person (F8). */
  conflict?: PendingConflict;
  /** Ended (plan closed, or session over): nothing more is written. */
  closed?: boolean;
}

const sessions = new Map<string, EditorSession>();

const sessionOf = (dmpId: string): EditorSession => {
  let session = sessions.get(dmpId);
  if (!session) {
    session = {
      dmpId,
      timer: null,
      queue: Promise.resolve(),
      busy: 0,
      lastSaved: {},
      refused: new Map(),
    };
    sessions.set(dmpId, session);
  }
  return session;
};

const stopTimer = (session: EditorSession) => {
  if (session.timer) clearTimeout(session.timer);
  session.timer = null;
};

/** Ends a plan's session: its timer stops and late answers are ignored. */
const endSession = (dmpId: string) => {
  const session = sessions.get(dmpId);
  if (!session) return;
  stopTimer(session);
  session.closed = true;
  sessions.delete(dmpId);
};

/**
 * `theirs`, with what changed here since `base` merged in, down to single
 * fields of single items (see merge3): where both sides changed the same
 * thing, the edit made here wins.
 */
const rebase = (current: DmpDraft, base: DmpDraft, theirs: DmpDraft) =>
  merge3(base, current, theirs);

// --- Unsaved edits kept across a lost session (F21) -----------------------
// Kept per person and plan, offered back only to the same person, and only
// for a week. Never written when the person chose to drop their edits.

const UNSAVED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const unsavedKey = (userId: string, dmpId: string) =>
  storageKey(`unsaved/${userId}/${dmpId}`);

interface UnsavedEdits {
  draft: DmpDraft;
  base: DmpDraft;
  at: number;
}

const keepUnsaved = (userId: string, dmpId: string, edits: UnsavedEdits) => {
  try {
    localStorage.setItem(unsavedKey(userId, dmpId), JSON.stringify(edits));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
};

const takeUnsaved = (
  userId: string | null,
  dmpId: string,
): UnsavedEdits | null => {
  if (!userId) return null;
  const key = unsavedKey(userId, dmpId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    localStorage.removeItem(key);
    const edits = JSON.parse(raw) as UnsavedEdits;
    return Date.now() - edits.at < UNSAVED_TTL_MS ? edits : null;
  } catch {
    return null;
  }
};

/**
 * A plan id as stored, or null: plan ids are UUIDs, but anything shaped
 * like an id passes (tests use short ones); junk, empty or overlong values
 * don't.
 */
export const planIdOrNull = (value: unknown): string | null =>
  typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value)
    ? value
    : null;

/**
 * Stored state from an older version. Version 4 kept `currentDmpId`, which
 * meant both "open here" and "last opened": it carries over as the last
 * opened only. Anything older, newer or unreadable starts with none.
 */
export const migrateDmpsState = (
  persisted: unknown,
  version: number,
): { lastActiveDmpId: string | null } => ({
  lastActiveDmpId:
    version === 4
      ? planIdOrNull(
          (persisted as { currentDmpId?: unknown } | null | undefined)
            ?.currentDmpId,
        )
      : null,
});

/** Numbers each openDmp, so a late answer can tell it was overtaken. */
let openGeneration = 0;

/** Who the open plans belong to: the session they were opened in. */
let sessionOwner: string | null = getSessionUserId();

/**
 * A plan's name for a notice: its own editor copy's title first (a rename
 * may not be saved yet), then the library's (audit F-4).
 */
const planName = (dmpId: string): string => {
  const session = sessions.get(dmpId);
  const title: unknown =
    (session?.parked?.draft ?? session?.lastSaved)?.title ||
    useDmpStore.getState().dmps.find((d) => d.dmp_id === dmpId)?.title;
  return typeof title === "string" && title.trim()
    ? title.trim()
    : "Untitled plan";
};

/** Whether plan `dmpId` is the one open now, so its screens are on show. */
export const isOnPlan = (dmpId: string | null) =>
  dmpId !== null && useDmpStore.getState().openDmpId === dmpId;

/**
 * `title` for a notice about plan `dmpId`, naming the plan when it isn't the
 * one open: for work that finishes after the person moved on (Phase 4,
 * after audit F-4). While it's open, "this plan" is clear: `title` as is.
 */
export const aboutPlan = (title: string, dmpId: string | null) =>
  dmpId === null || isOnPlan(dmpId) ? title : `${title} \u2014 ${planName(dmpId)}`;

export const useDmpStore = create<DmpDraftState>()(
  persist(
    (set, get) => {
      /** Saves the plan's edits a moment after the typing stops. */
      const schedule = (session: EditorSession) => {
        stopTimer(session);
        session.timer = setTimeout(() => {
          session.timer = null;
          void flush(session);
        }, SAVE_DELAY_MS);
      };

      /** Whether `dmpId` is the plan the editor holds: no other is changed. */
      const owns = (dmpId: string | null): dmpId is string =>
        dmpId !== null && get().openDmpId === dmpId;

      /**
       * The plan's name, for a notice about it that comes once another plan
       * is on screen; null while it's the one open, where "this plan" is
       * clear (audit F-4).
       */
      const elsewhere = (dmpId: string): string | null =>
        owns(dmpId) ? null : planName(dmpId);
      /** `title`, naming the plan when it isn't the one on screen. */
      const about = (title: string, dmpId: string) => {
        const name = elsewhere(dmpId);
        return name ? `${title} \u2014 ${name}` : title;
      };

      /** Marks the open plan's draft changed and schedules its save. */
      const touch = (dmpId: string) => {
        set({ saveState: "unsaved", draftUpdatedAt: new Date() });
        schedule(sessionOf(dmpId));
      };

      /** Shows the plan's clashes, if it's the open one. */
      const showConflict = (session: EditorSession) => {
        if (get().openDmpId === session.dmpId && !session.closed)
          set({ conflict: conflictView(session) });
      };

      /**
       * `theirs` with this side's edits since `base` on top. Against another
       * session's save, clashes are recorded for the person (F8); against an
       * AI redraft (`session.base`), the person's edit wins, as agreed in
       * review A.
       */
      const rebaseFor = (
        session: EditorSession,
        current: DmpDraft,
        theirs: DmpDraft,
        revision: number,
      ) => {
        if (session.base) return rebase(current, session.base, theirs);
        const base = session.lastSaved;
        const { merged, conflicts } = merge3Detailed(base, current, theirs);
        noteConflicts(session, conflicts, base, theirs, revision);
        showConflict(session);
        return merged;
      };

      /** The plan's editor state: the store's if it's open, else parked. */
      const editorOf = (session: EditorSession) =>
        session.parked
          ? { draft: session.parked.draft, revision: session.parked.revision }
          : get().openDmpId === session.dmpId && !session.closed
            ? { draft: get().draft, revision: get().draftRevision }
            : null;

      const isDirty = (session: EditorSession) =>
        session.parked
          ? session.parked.dirty
          : get().openDmpId === session.dmpId &&
            get().saveState !== "saved";

      /** Writes to the plan's own editor state, wherever it lives now. */
      const writeEditor = (
        session: EditorSession,
        patch: {
          draft?: DmpDraft;
          revision?: number;
          saveState?: DmpDraftState["saveState"];
          heldBack?: HeldItem[];
        },
      ) => {
        if (session.closed) return;
        if (session.parked) {
          const parked = session.parked;
          if (patch.draft) parked.draft = patch.draft;
          if (patch.revision !== undefined) parked.revision = patch.revision;
          if (patch.saveState) parked.dirty = patch.saveState !== "saved";
          // Keep the library card in step with what the server now holds.
          if (patch.revision !== undefined)
            set((state) => ({
              dmps: state.dmps.map((d) =>
                d.dmp_id === session.dmpId
                  ? {
                      ...d,
                      draft: parked.draft,
                      draft_revision: parked.revision,
                    }
                  : d,
              ),
            }));
          return;
        }
        if (get().openDmpId !== session.dmpId) return;
        set({
          ...(patch.draft ? { draft: patch.draft } : {}),
          ...(patch.revision !== undefined
            ? { draftRevision: patch.revision }
            : {}),
          ...(patch.saveState ? { saveState: patch.saveState } : {}),
          ...(patch.heldBack ? { heldBack: patch.heldBack } : {}),
        });
      };

      /** One save of the plan's current edits. Runs only from `flush`. */
      const saveOnce = async (session: EditorSession): Promise<boolean> => {
        const id = session.dmpId;
        const start = editorOf(session);
        if (!start || session.closed || !isDirty(session)) return true;
        // Nothing is saved over either side until the person has decided.
        if (hasConflict(session)) return false;
        writeEditor(session, { saveState: "saving" });
        const { refused } = session;
        // Whose save this is: refused, it's sent again only for them, never
        // in the name of whoever signed in meanwhile.
        const signedIn = currentSession();
        const attempt = async (draft: DmpDraft, revision: number) => {
          let send = withoutRefused(draft, refused);
          // Each refusal holds back one part; a draft only has so many.
          for (let tries = 0; ; tries++) {
            try {
              const saved = await dmpsApi.saveDraft(id, send, revision);
              session.lastSaved = send;
              writeEditor(session, { revision: saved.draft_revision });
              return;
            } catch (err) {
              if (!isCurrentSession(signedIn)) throw err;
              const part = tries < 25 ? refusedPart(send, err) : null;
              if (!part) throw err;
              refused.set(part.key, {
                field: part.field,
                message: part.message,
              });
              send = withoutRefused(send, refused);
            }
          }
        };
        try {
          try {
            await attempt(start.draft, start.revision);
          } catch (err) {
            if (!isCurrentSession(signedIn)) throw err;
            if (!(err instanceof ApiError) || err.code !== "draft_conflict")
              throw err;
            // Someone saved first: take theirs, put ours on top. Rebase
            // what's in the editor now, so typing during the failed save
            // isn't dropped.
            const conflict = err.details as unknown as DraftConflict;
            const current = editorOf(session)?.draft ?? start.draft;
            const theirs = readDraft(conflict.draft);
            const merged = rebaseFor(
              session,
              current,
              theirs,
              conflict.draft_revision,
            );
            session.lastSaved = theirs;
            writeEditor(session, { draft: merged });
            if (hasConflict(session)) {
              // Clashes: wait for the person. The draft is theirs plus our
              // edits, at their revision; nothing more is sent.
              writeEditor(session, {
                revision: conflict.draft_revision,
                saveState: "unsaved",
              });
              return false;
            }
            await attempt(merged, conflict.draft_revision);
          }
          // Edits made while saving stay unsaved. Held-back parts don't
          // count: they wait for an edit, not another save.
          const now = editorOf(session)?.draft;
          if (!now) return true;
          prune(now, refused);
          const dirty = !sameValue(
            withoutRefused(now, refused),
            session.lastSaved,
          );
          writeEditor(session, {
            saveState: dirty ? "unsaved" : "saved",
            heldBack: describeHeld(now, refused),
          });
          if (dirty && !session.closed) schedule(session);
          return true;
        } catch (err) {
          // A session that ended (sign-out, plan closed) has nobody to tell.
          if (session.closed) return false;
          if (err instanceof ApiError && err.code === "plan_archived") {
            // Archived elsewhere (another tab, another device): retrying
            // can't help. Keep the edits where sign-out keeps them, so they
            // come back if the plan is unarchived, and fetch the plan so its
            // screen says it's archived.
            const now = editorOf(session)?.draft ?? start.draft;
            if (sessionOwner)
              keepUnsaved(sessionOwner, id, {
                draft: now,
                base: stashBase(session),
                at: Date.now(),
              });
            stopTimer(session);
            writeEditor(session, { saveState: "unsaved" });
            const name = elsewhere(id);
            useToastStore.getState().toast({
              title: name
                ? `\u201c${name}\u201d was archived`
                : "This plan was archived",
              description:
                "Your changes weren't saved. They're kept, and come back if you unarchive the plan.",
            });
            void get()
              .refreshDmp(id)
              .catch(() => {});
            return false;
          }
          writeEditor(session, { saveState: "error" });
          return fail(about("Your changes weren't saved", id), err);
        }
      };

      /**
       * Saves the plan now. Saves of one plan never overlap: each caller
       * waits its turn, then saves whatever is still unsaved by then, with
       * the revision the save before it got back.
       */
      const flush = (session: EditorSession): Promise<boolean> => {
        stopTimer(session);
        session.busy += 1;
        const run = session.queue
          .then(() => saveOnce(session))
          .finally(() => {
            session.busy -= 1;
          });
        session.queue = run.catch(() => undefined);
        return run;
      };

      /** Runs after any save of the plan that's queued or running. */
      const afterSaves = (session: EditorSession, step: () => void) => {
        const run = session.queue.then(step);
        session.queue = run.catch(() => undefined);
        return run;
      };

      /**
       * Applies a change to `dmpId`'s draft and schedules the save, only if
       * it's the plan open in the editor. True if applied.
       */
      const edit = (
        dmpId: string | null,
        update: (state: DmpDraftState) => Partial<DmpDraftState>,
      ) => {
        if (!owns(dmpId)) return false;
        const before = get().draft;
        set(update);
        useProposalAnalysisStore
          .getState()
          .retireChanged(dmpId, before, get().draft);
        touch(dmpId);
        return true;
      };

      const putRecord = (record: DmpRecord) =>
        set((state) => ({
          dmps: state.dmps.some((d) => d.dmp_id === record.dmp_id)
            ? state.dmps.map((d) => (d.dmp_id === record.dmp_id ? record : d))
            : [record, ...state.dmps],
        }));

      /** Loads a server plan into the editor (and the library). */
      const load = (plan: ServerDmp) => {
        const record = toRecord(
          plan,
          get().dmps.find((d) => d.dmp_id === plan.dmp_id)?.tasks_generated,
        );
        putRecord(record);
        if (get().openDmpId === plan.dmp_id && plan.draft) {
          set({
            status: record.status,
            draftCreatedAt: record.created_at,
            draftUpdatedAt: record.updated_at,
          });
          const session = sessionOf(plan.dmp_id);
          const revision = plan.draft_revision ?? 0;
          const take = () => {
            if (get().openDmpId !== plan.dmp_id || session.closed) return;
            if (revision < get().draftRevision) {
              // An older answer than one already applied (the plan was
              // reopened, or saved, since this was asked): ignore it.
            } else if (get().saveState === "saved" && !session.base) {
              // Nothing unsaved here: the server's copy is the draft.
              session.lastSaved = record.draft;
              set({
                draft: record.draft,
                draftRevision: revision,
                saveState: "saved",
              });
            } else if (revision > get().draftRevision) {
              // Unsaved edits, and the server moved on: their draft with
              // ours on top (F2, F20).
              const current = get().draft;
              const merged = rebaseFor(session, current, record.draft, revision);
              session.lastSaved = record.draft;
              const dirty = !sameValue(
                withoutRefused(merged, session.refused),
                record.draft,
              );
              set({
                draft: merged,
                draftRevision: revision,
                saveState: dirty ? "unsaved" : "saved",
              });
              if (dirty) schedule(session);
            }
            // Otherwise our copy is as new as the server's, plus edits that
            // are still to be saved: keep it.
            // Not into an archived plan: it takes no saves. They wait for
            // it to be unarchived.
            const kept = record.archived_at
              ? null
              : takeUnsaved(sessionOwner, plan.dmp_id);
            if (kept) {
              // Edits left unsaved when the last session ended (F21).
              const recovered = merge3Detailed(kept.base, kept.draft, get().draft);
              noteConflicts(
                session,
                recovered.conflicts,
                kept.base,
                get().draft,
                get().draftRevision,
              );
              set({ draft: recovered.merged });
              showConflict(session);
              touch(plan.dmp_id);
              useToastStore.getState().toast({
                title: { key: "planNotice.recoveredTitle" },
                description: { key: "planNotice.recoveredBody" },
              });
            }
          };
          // Never under a save that's in flight: its answer would land on
          // top of this copy.
          if (session.busy > 0) void afterSaves(session, take);
          else take();
        }
        return record;
      };

      /**
       * Runs a workflow action on `dmpId` with a fresh revision; refused
       * unless it's the plan open in the editor.
       */
      const act = async (
        dmpId: string | null,
        label: string,
        run: (id: string, revision: number) => Promise<unknown>,
      ) => {
        if (!owns(dmpId)) return false;
        const id = dmpId;
        const session = sessionOf(id);
        // Whose action this is: once someone else signs in, its outcome is
        // dropped quietly. No refetch in their name, no notice, no success
        // for their screen to show (audit R-1).
        const signedIn = currentSession();
        const stale = () => !isCurrentSession(signedIn);
        if (!(await get().flushDraft(id))) return false;
        if (stale()) return false;
        // The revision of this plan as its last save left it, wherever its
        // editor state is now (open, or parked if another plan was opened
        // meanwhile). Never the open editor's: that may be another plan's.
        const revision = editorOf(session)?.revision;
        if (revision === undefined) return false;
        try {
          await run(id, revision);
          if (stale()) return false;
          await get().refreshDmp(id);
          if (stale()) return false;
          return true;
        } catch (err) {
          if (stale()) return false;
          await get()
            .refreshDmp(id)
            .catch(() => undefined);
          if (stale()) return false;
          return fail(about(label, id), err);
        }
      };

      return {
        draft: emptyDraft,
        regenerating: {},
        coverage: null,
        provenance: null,
        status: "draft",
        tasksGenerated: false,
        dmps: [],
        libraryStatus: "idle",
        openDmpId: null,
        lastActiveDmpId: null,
        opening: false,
        openError: null,
        conflict: null,
        draftCreatedAt: new Date(),
        draftUpdatedAt: new Date(),
        draftRevision: 0,
        saveState: "saved",
        heldBack: [],
        restoredFrom: null,

        loadLibrary: async () => {
          const signedIn = currentSession();
          set({ libraryStatus: "loading" });
          try {
            const [live, archived] = await Promise.all([
              dmpsApi.list({ include: "versions" }),
              dmpsApi.list({ archived: true, include: "versions" }),
            ]);
            // Asked for someone who has signed out since: not theirs to see.
            if (!isCurrentSession(signedIn)) return;
            const known = new Map(get().dmps.map((d) => [d.dmp_id, d]));
            set({
              dmps: [...live, ...archived].map((p) => {
                const before = known.get(p.dmp_id);
                const record = toRecord(p, before?.tasks_generated);
                // Lists carry no content; keep what an earlier fetch had.
                return before && !p.draft && !p.review_snapshot
                  ? {
                      ...record,
                      draft: before.draft,
                      review_snapshot: before.review_snapshot,
                      dataset_count: before.dataset_count,
                      contributor_count: before.contributor_count,
                    }
                  : record;
              }),
              libraryStatus: "ready",
            });
          } catch (err) {
            if (!isCurrentSession(signedIn)) return;
            set({ libraryStatus: "error" });
            throw err;
          }
        },

        refreshDmp: async (id) => {
          const signedIn = currentSession();
          const plan = await dmpsApi.get(id);
          if (!isCurrentSession(signedIn)) return undefined;
          return load(plan);
        },

        openDmp: (id) => {
          // Not a plan id (a malformed link, say): nothing is fetched and
          // nothing changes, not the plan open nor the one last opened (F5).
          if (planIdOrNull(id) === null) return undefined;
          if (
            get().openDmpId === id &&
            !get().opening &&
            get().openError?.dmpId !== id
          )
            return get().dmps.find((d) => d.dmp_id === id);
          // Each open is numbered: an earlier one that answers late (after
          // the person moved to another plan) changes nothing but the
          // library card (F5).
          const generation = ++openGeneration;
          const cached = get().dmps.find((d) => d.dmp_id === id);
          // The plan being left keeps its edits, and saves them now (F1).
          const leaving = get().openDmpId;
          if (leaving && leaving !== id) {
            const left = sessionOf(leaving);
            const dirty = get().saveState !== "saved";
            left.parked = {
              draft: get().draft,
              revision: get().draftRevision,
              dirty,
            };
            stopTimer(left);
            if (dirty) void flush(left);
          }
          const session = sessionOf(id);
          const parked = session.parked;
          session.parked = undefined;
          if (!parked) session.lastSaved = cached?.draft ?? {};
          set({
            openDmpId: id,
            lastActiveDmpId: id,
            opening: true,
            draft: parked?.draft ?? cached?.draft ?? emptyDraft,
            status: cached?.status ?? "draft",
            draftRevision: parked?.revision ?? cached?.draft_revision ?? 0,
            provenance: cached?.provenance ?? null,
            coverage: null,
            restoredFrom: null,
            openError: null,
            saveState: parked?.dirty ? "unsaved" : "saved",
            heldBack: parked
              ? describeHeld(parked.draft, session.refused)
              : [],
            conflict: conflictView(session),
          });
          if (parked?.dirty && session.busy === 0) schedule(session);
          get()
            .refreshDmp(id)
            .catch((err) => {
              if (generation !== openGeneration) return;
              set({
                openError: {
                  dmpId: id,
                  kind:
                    err instanceof ApiError && err.status === 404
                      ? "not_found"
                      : err instanceof ApiError && err.status === 403
                        ? "forbidden"
                        : "failed",
                },
              });
            })
            .finally(() => {
              if (generation === openGeneration) set({ opening: false });
            });
          return cached;
        },

        releasePlan: (id) => {
          const session = sessions.get(id);
          if (
            get().openDmpId !== id ||
            get().saveState !== "saved" ||
            (session && (session.busy > 0 || session.timer !== null))
          )
            return false;
          endSession(id);
          set((state) => ({
            ...(state.lastActiveDmpId === id ? { lastActiveDmpId: null } : {}),
            conflict: null,
            openDmpId: null,
            draft: emptyDraft,
            status: "draft",
            draftRevision: 0,
            saveState: "saved",
            coverage: null,
            provenance: null,
            restoredFrom: null,
            heldBack: [],
          }));
          return true;
        },

        flushDraft: async (dmpId) => {
          if (!owns(dmpId)) return false;
          return flush(sessionOf(dmpId));
        },

        flushAll: async () => {
          const results = await Promise.all(
            [...sessions.values()]
              .filter(
                (session) =>
                  session.busy > 0 ||
                  session.timer !== null ||
                  isDirty(session),
              )
              .map((session) => flush(session)),
          );
          return results.every(Boolean) && !hasUnsavedEdits();
        },

        abandonUnsaved: () => {
          [...sessions.keys()].forEach(endSession);
          set({ saveState: "saved" });
        },

        chooseConflict: (dmpId, key, choice) => {
          const session = sessions.get(dmpId);
          const item = session?.conflict?.items.get(key);
          if (!session || !item || get().openDmpId !== dmpId) return;
          item.choice = choice ?? undefined;
          showConflict(session);
        },

        chooseAllConflicts: (dmpId, choice) => {
          const session = sessions.get(dmpId);
          if (!session?.conflict || get().openDmpId !== dmpId) return;
          session.conflict.items.forEach((item) => {
            item.choice = choice;
          });
          showConflict(session);
        },

        applyConflicts: async (dmpId, revision) => {
          const session = sessions.get(dmpId);
          const pending = session?.conflict;
          if (!session || !pending || get().openDmpId !== dmpId)
            return "none";
          // Picks made against an older server copy don't apply to a newer.
          if (pending.revision !== revision) return "stale";
          const items = [...pending.items.values()];
          if (items.some((item) => !item.choice)) return "unresolved";
          const current = get().draft;
          const draft = items.reduce(
            (next, item) =>
              setAtPath(
                next,
                item.path,
                item.choice === "theirs"
                  ? item.theirs
                  : conflictMine(item, current),
              ),
            current,
          );
          session.conflict = undefined;
          set({
            draft,
            conflict: null,
            saveState: "unsaved",
            draftUpdatedAt: new Date(),
          });
          // Saved against the revision the clash was found at: if the
          // server moved on meanwhile, the save conflicts and the parts it
          // changed again come back to decide.
          const saved = await flush(session);
          if (saved) return "applied";
          return session.conflict ? "conflict" : "failed";
        },

        unarchiveDmp: async (id) => {
          const signedIn = currentSession();
          try {
            const unarchived = await dmpsApi.unarchive(id);
            if (!isCurrentSession(signedIn)) return false;
            putRecord(toRecord(unarchived));
            // Still open here (it was archived from elsewhere): edits held
            // back while it was archived come back now, and save.
            if (get().openDmpId === id)
              await get()
                .refreshDmp(id)
                .catch(() => {});
            // Not for the next person's screen to go on with.
            if (!isCurrentSession(signedIn)) return false;
            return true;
          } catch (err) {
            if (!isCurrentSession(signedIn)) return false;
            return failWith("planAction.unarchiveFailed", err);
          }
        },

        activeVersion: () => {
          const { dmps, openDmpId } = get();
          const record = dmps.find((d) => d.dmp_id === openDmpId);
          return record?.versions.find(
            (v) => v.number === record.active_version,
          );
        },

        pendingVersion: () => {
          const { dmps, openDmpId } = get();
          return dmps
            .find((d) => d.dmp_id === openDmpId)
            ?.versions.find((v) => v.status === "pending");
        },

        pendingChanges: () => {
          const { dmps, openDmpId, draft } = get();
          const record = dmps.find((d) => d.dmp_id === openDmpId);
          if (!record?.active_version || !record.review_snapshot) return [];
          return diffPlans(record.review_snapshot, draft);
        },

        saveMinorEdits: (dmpId) =>
          act(dmpId, "Minor edits weren't saved", (id, rev) =>
            dmpsApi.saveMinorEdits(id, rev),
          ),

        submitRevision: (dmpId) =>
          act(dmpId, "The revision wasn't submitted", (id, rev) =>
            dmpsApi.submitRevision(id, rev),
          ),

        restoreVersion: async (dmpId, number) => {
          const ok = await act(dmpId, "That version wasn't restored", (id, rev) =>
            dmpsApi.restore(id, number, rev),
          );
          // Shown with the plan it was for: if another plan is open now, it
          // isn't told (and A's notice is reset when A opens again anyway).
          if (ok && get().openDmpId === dmpId) {
            const active = get().dmps.find((d) => d.dmp_id === dmpId)
              ?.active_version;
            set({ restoredFrom: number === active ? null : number });
          }
          return ok;
        },

        submitForApproval: (dmpId) =>
          act(dmpId, "The plan wasn't submitted", (id, rev) =>
            dmpsApi.submit(id, rev),
          ),

        finalize: (dmpId) =>
          act(dmpId, "The plan wasn't finalized", (id, rev) =>
            dmpsApi.finalize(id, rev),
          ),

        approveDmp: async (dmpId, approver, note) => {
          const signedIn = currentSession();
          try {
            const record = await get().refreshDmp(dmpId);
            const pending = record?.versions.find(
              (v) => v.status === "pending",
            );
            if (!pending) return false;
            await dmpsApi.approve(
              dmpId,
              pending.number,
              approver.position,
              note,
            );
            // Decided, for who decided it. Once someone else signs in: no
            // refetch in their name, no success for their screen to show.
            if (!isCurrentSession(signedIn)) return false;
            await get().refreshDmp(dmpId);
            if (!isCurrentSession(signedIn)) return false;
            return true;
          } catch (err) {
            if (!isCurrentSession(signedIn)) return false;
            return failWith("planAction.approveFailed", err);
          }
        },

        returnDmp: async (dmpId, approver, note) => {
          const signedIn = currentSession();
          try {
            const record = await get().refreshDmp(dmpId);
            const pending = record?.versions.find(
              (v) => v.status === "pending",
            );
            if (!pending) return false;
            await dmpsApi.reject(
              dmpId,
              pending.number,
              approver.position,
              note,
            );
            // Decided, for who decided it. Once someone else signs in: no
            // refetch in their name, no success for their screen to show.
            if (!isCurrentSession(signedIn)) return false;
            await get().refreshDmp(dmpId);
            if (!isCurrentSession(signedIn)) return false;
            return true;
          } catch (err) {
            if (!isCurrentSession(signedIn)) return false;
            return failWith("planAction.returnFailed", err);
          }
        },

        markTasksGenerated: (dmpId) =>
          set((state) => ({
            tasksGenerated:
              dmpId === state.openDmpId ? true : state.tasksGenerated,
            dmps: state.dmps.map((d) =>
              d.dmp_id === dmpId ? { ...d, tasks_generated: true } : d,
            ),
          })),

        setField: (dmpId, key, value) => {
          const edited = edit(dmpId, (state) => ({
            draft: { ...state.draft, [key]: value },
            provenance: withoutProvenance(state.provenance, [String(key)]),
          }));
          if (edited && dmpId)
            useProposalAnalysisStore.getState().retire(dmpId, [String(key)]);
        },

        addContributor: (dmpId) =>
          edit(dmpId, (state) => {
            const list = state.draft.contributor ?? [];
            const next = createEmptyContributor();
            if (list.length === 0) next.is_contact = true;
            return { draft: { ...state.draft, contributor: [...list, next] } };
          }),

        addContributorFromProfile: (dmpId) => {
          if (!owns(dmpId)) return false;
          const user = useAuthStore.getState().user;
          if (!user?.user_id) return false;
          const list = get().draft.contributor ?? [];
          if (list.some((c) => c.user_id === user.user_id)) return false;
          const next: Contributor = {
            ...createEmptyContributor(),
            ...contributorFromUser(user),
            is_contact: !list.some((c) => c.is_contact),
          };
          return edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              contributor: [...(state.draft.contributor ?? []), next],
            },
          }));
        },

        updateContributor: (dmpId, id, patch) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              contributor: (state.draft.contributor ?? []).map((c) =>
                c.contributor_id === id ? { ...c, ...patch } : c,
              ),
            },
          })),

        removeContributor: (dmpId, id) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              contributor: (state.draft.contributor ?? []).filter(
                (c) => c.contributor_id !== id,
              ),
            },
          })),

        setPrimaryContact: (dmpId, id) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              contributor: (state.draft.contributor ?? []).map((c) => ({
                ...c,
                is_contact: c.contributor_id === id,
              })),
            },
          })),

        addCost: (dmpId) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              cost: [...(state.draft.cost ?? []), createEmptyCost()],
            },
          })),

        updateCost: (dmpId, id, patch) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              cost: (state.draft.cost ?? []).map((c) =>
                c.cost_id === id ? { ...c, ...patch } : c,
              ),
            },
          })),

        removeCost: (dmpId, id) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              cost: (state.draft.cost ?? []).filter((c) => c.cost_id !== id),
            },
          })),

        addDataset: (dmpId, type) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              dataset: [
                ...(state.draft.dataset ?? []),
                createEmptyDataset(type),
              ],
            },
          })),

        datasetExists: (dmpId, datasetId) => {
          const state = get();
          const record = state.dmps.find((d) => d.dmp_id === dmpId);
          // A plan in force answers from the content the server shares for
          // it, so an output removed in an unapproved edit still exists.
          const list = record?.active_version
            ? record.review_snapshot?.dataset
            : state.openDmpId === dmpId
              ? state.draft.dataset
              : record?.draft.dataset;
          return (list ?? []).some((d) => d.dataset_id === datasetId);
        },

        updateDataset: (dmpId, id, patch) => {
          const index = (get().draft.dataset ?? []).findIndex(
            (d) => d.dataset_id === id,
          );
          const touched = Object.keys(patch).map(
            (k) => `dataset[${index}].${k}`,
          );
          const edited = edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              dataset: (state.draft.dataset ?? []).map((d) =>
                d.dataset_id === id ? ({ ...d, ...patch } as Dataset) : d,
              ),
            },
            provenance: withoutProvenance(state.provenance, touched),
          }));
          if (edited && dmpId)
            useProposalAnalysisStore.getState().retire(dmpId, touched);
        },

        removeDataset: (dmpId, id) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              dataset: (state.draft.dataset ?? []).filter(
                (d) => d.dataset_id !== id,
              ),
            },
          })),

        changeDatasetDomain: (dmpId, id, domain) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              dataset: (state.draft.dataset ?? []).map((d) => {
                if (d.dataset_id !== id) return d;
                // Profiles are strict: values the new domain has no field
                // for would fail validation forever, so they go.
                const known = new Set(
                  getDomainProfile(domain).fields.map((f) => f.key),
                );
                return {
                  ...d,
                  domain,
                  domain_metadata: Object.fromEntries(
                    Object.entries(d.domain_metadata ?? {}).filter(([key]) =>
                      known.has(key),
                    ),
                  ),
                };
              }),
            },
          })),

        changeDatasetType: (dmpId, id, type) =>
          edit(dmpId, (state) => ({
            draft: {
              ...state.draft,
              dataset: (state.draft.dataset ?? []).map((d) => {
                if (d.dataset_id !== id) return d;
                const fresh = createEmptyDataset(type);
                const {
                  type: _old,
                  schema_fields: _fields,
                  ...kept
                } = d as Dataset & { schema_fields?: unknown };
                return { ...fresh, ...kept, type } as Dataset;
              }),
            },
          })),

        draftFor: (scope) => {
          const state = get();
          if (scope === state.openDmpId) return state.draft;
          return state.dmps.find((d) => d.dmp_id === scope)?.draft;
        },

        analyzeProposal: async ({
          projectId,
          fileId,
          direction,
          replace,
          signal,
        }) => {
          const from = get().openDmpId;
          const signedIn = currentSession();
          // Which open this run started under: any plan opened since (even
          // the same one again, A → B → A) means the person moved on.
          const startedUnder = openGeneration;
          // Redrafting the open plan replaces its draft on the server: save
          // what's typed first, and remember where the run started, so
          // anything typed while it runs goes on top of the AI's draft
          // instead of under it (F20).
          const session =
            replace && replace === from ? sessionOf(replace) : null;
          let base: DmpDraft | undefined;
          if (session) {
            if (!(await flush(session)))
              throw new AnalyzeProposalError(
                "not_saved",
                "Your changes weren't saved, so the plan wasn't redrafted.",
              );
            // The plan's own draft as the save left it, wherever it is now:
            // the editor may hold another plan by now (audit F-1). None if
            // its session ended meanwhile (signed out): nothing is redrafted.
            const own = session.closed ? null : editorOf(session);
            if (!own)
              throw new AnalyzeProposalError(
                "closed",
                "The plan was closed, so it wasn't redrafted.",
              );
            base = own.draft;
            session.base = base;
          }
          try {
            const result = await analyzeProposalStream(
              {
                project_id: projectId,
                file_id: fileId,
                ...(replace ? { dmp_id: replace } : {}),
                ...(direction?.trim() ? { direction: direction.trim() } : {}),
              },
              { signal },
            );
            const dmpId = result.dmpId ?? replace;
            if (!dmpId)
              throw new AnalyzeProposalError(
                "no_plan",
                "The analysis didn't produce a plan.",
              );
            // The person who asked has signed out: the plan is theirs, on
            // the server; nothing of it is fetched or opened here (F-2).
            if (!isCurrentSession(signedIn))
              return { coverage: "ok" as Coverage, dmpId, opened: false };
            useProposalAnalysisStore
              .getState()
              .take(dmpId, readProposalAnalysis(result));
            // Still where they started (nothing opened since)? Then take
            // them to the plan.
            const opened =
              startedUnder === openGeneration && get().openDmpId === from;
            if (opened) get().openDmp(dmpId);
            // The AI has run: failing from here on, trying again would run
            // it (and spend) again. The same error goes on, marked.
            const record = await get()
              .refreshDmp(dmpId)
              .catch((err: unknown) => {
                throw markRetryUnsafe(err);
              });
            if (!isCurrentSession(signedIn))
              return { coverage: "ok" as Coverage, dmpId, opened: false };
            // The server doesn't report coverage; a draft that leaves much of
            // the submission checklist open counts as thin.
            const unmet = record?.readiness?.unmet_items.length ?? 0;
            const coverage: Coverage = unmet > 3 ? "low" : "ok";
            // It describes this plan: shown only while it's the open one.
            if (get().openDmpId === dmpId) set({ coverage });
            void get()
              .loadLibrary()
              .catch(() => undefined);
            return { coverage, dmpId, opened };
          } finally {
            syncQuota();
            if (session)
              void afterSaves(session, () => {
                if (session.base === base) session.base = undefined;
              });
          }
        },

        startManual: async (projectId) => {
          const signedIn = currentSession();
          // Which plan was on screen: if the person opens another while
          // this one is made, the new plan is listed, not opened over it.
          const startedUnder = openGeneration;
          const from = get().openDmpId;
          try {
            let plan = await dmpsApi.create(projectId);
            // Made for someone who has signed out since: not opened here,
            // and nothing more is saved to it in the next person's name.
            if (!isCurrentSession(signedIn)) return undefined;
            // Written in Thai unless the researcher changes it. Saved before
            // the plan opens, so every copy loaded afterwards has it; a
            // local edit would race the fetch that opening starts.
            if (!readDraft(plan.draft).language) {
              const saved = await dmpsApi
                .saveDraft(
                  plan.dmp_id,
                  { ...readDraft(plan.draft), language: DEFAULT_LANGUAGE },
                  plan.draft_revision ?? 0,
                )
                // Not worth failing the new plan over: it opens without one.
                .catch(() => null);
              if (saved)
                plan = {
                  ...plan,
                  draft: saved.draft,
                  draft_revision: saved.draft_revision,
                };
            }
            if (!isCurrentSession(signedIn)) return undefined;
            if (startedUnder !== openGeneration || get().openDmpId !== from) {
              putRecord(toRecord(plan));
              return plan.dmp_id;
            }
            get().openDmp(plan.dmp_id);
            load(plan);
            return plan.dmp_id;
          } catch (err) {
            if (!isCurrentSession(signedIn)) return undefined;
            failWith("planAction.startFailed", err);
            return undefined;
          }
        },

        regenerateField: async (dmpId, target, label, direction) => {
          if (!owns(dmpId)) return;
          const id = dmpId;
          const field = fieldOf(get().draft, target);
          // Free text only; the researcher's own words only reworded.
          const mode = regenerateMode(field.policy);
          if (!mode || !field.path) return;
          const current = typeof field.value === "string" ? field.value : "";
          if (
            mode === "polish" &&
            (!current.trim() || !isWordingOnly(direction))
          )
            return;
          const flag = regenerateFlag(target);
          // Once someone else signs in, nothing more of this run is loaded,
          // shown or asked for in their name (audit R-2).
          const signedIn = currentSession();
          const stale = () => !isCurrentSession(signedIn);
          set((s) => ({
            regenerating: {
              ...s.regenerating,
              [id]: { ...s.regenerating[id], [flag]: true },
            },
          }));
          try {
            if (!(await get().flushDraft(id))) return;
            // Not run in the next person's name, nor on their budget.
            if (stale()) return;
            await runAiAction(id, "regenerate-field", {
              path: field.path,
              label,
              mode,
              current_text: current,
              direction:
                direction.kind === "custom" || direction.kind === "emphasize"
                  ? `${direction.kind}: ${direction.detail}`
                  : direction.kind,
            });
            if (stale()) return;
            // The suggestion is on the plan's thread; it shows under the field.
            await useAiThread.getState().reload(id);
            if (stale()) return;
            useToastStore.getState().toast({
              title: about(`${label}: suggestion ready`, id),
              description:
                "Review it under the field. Nothing changes until you accept it.",
            });
          } catch (err) {
            if (stale()) return;
            // Once another plan is open, Try again would do nothing there.
            reportAiError(err, {
              what: about(`regenerate ${label}`, id),
              retry: owns(id)
                ? () => void get().regenerateField(id, target, label, direction)
                : undefined,
            });
          } finally {
            // (After a change of person, their state starts empty anyway.)
            if (!stale()) {
              // Only this plan's flag for this field goes.
              set((s) => {
                const { [flag]: _done, ...rest } = s.regenerating[id] ?? {};
                const { [id]: _plan, ...others } = s.regenerating;
                return {
                  regenerating:
                    Object.keys(rest).length > 0
                      ? { ...others, [id]: rest }
                      : others,
                };
              });
              syncQuota();
            }
          }
        },

        eligibleBatchTargets: () => {
          const { draft } = get();
          const targets: BatchTarget[] = [];
          // The per-field rule, "rewrite" side only: the researcher's own
          // text is polished one field at a time, where they can see it.
          const prose = (policies: Record<string, FieldPolicy>) =>
            Object.keys(policies).filter(
              (key) =>
                !key.includes(".") &&
                regenerateMode(policies[key]) === "rewrite",
            );
          const text = (value: unknown) =>
            typeof value === "string" ? value : "";

          prose(dmpFieldPolicy).forEach((key) => {
            targets.push({
              id: `dmp:${key}`,
              scope: "dmp",
              key,
              label: tr("improve.planField", {
                field:
                  getLocale() === "en"
                    ? batchLabel(key).toLowerCase()
                    : `field.${key}` in messages
                      ? tr(`field.${key}` as MessageKey)
                      : batchLabel(key),
              }),
              group: tr("path.planDetails"),
              value: text(draft[key as keyof DmpDraft]),
            });
          });
          (draft.dataset ?? []).forEach((d) => {
            prose(datasetFieldPolicy).forEach((key) => {
              targets.push({
                id: `dataset:${d.dataset_id}:${key}`,
                scope: "dataset",
                datasetId: d.dataset_id as string,
                key,
                label:
                  getLocale() !== "en" && `field.${key}` in messages
                    ? tr(`field.${key}` as MessageKey)
                    : batchLabel(key),
                group: d.title || tr("outputs.untitled"),
                value: text(d[key as keyof Dataset]),
              });
            });
          });
          return targets.filter((t) => t.value.trim().length > 0);
        },

        closeDraft: async (dmpId) => {
          // Only the plan open in the editor is closed from it.
          if (!owns(dmpId)) return "kept";
          const id = dmpId;
          const signedIn = currentSession();
          const record = get().dmps.find((d) => d.dmp_id === id);
          const clear = () => {
            endSession(id);
            // Another plan opened while this one was being closed: its
            // editor, draft and conflict are its own. Only "continue" can
            // still point here.
            if (get().openDmpId !== id) {
              if (get().lastActiveDmpId === id) set({ lastActiveDmpId: null });
              return;
            }
            set((state) => ({
              ...(state.lastActiveDmpId === id ? { lastActiveDmpId: null } : {}),
              conflict: null,
              openDmpId: null,
              draft: emptyDraft,
              status: "draft",
              draftRevision: 0,
              saveState: "saved",
              coverage: null,
              provenance: null,
              restoredFrom: null,
            }));
          };
          // Leaving the plan drops its unsaved edits, but a save already on
          // its way must land before the plan is discarded or archived.
          const session = sessionOf(id);
          stopTimer(session);
          await session.queue;
          // Once someone else signs in, nothing is archived or discarded in
          // their name, and the plan open now is theirs.
          if (!isCurrentSession(signedIn)) return "kept";
          try {
            if (record && record.versions.length > 0) {
              // Submitted: only the unsubmitted edits go.
              await dmpsApi.discard(id);
              if (!isCurrentSession(signedIn)) return "kept";
              await get().refreshDmp(id);
              if (!isCurrentSession(signedIn)) return "kept";
              clear();
              return "discarded";
            }
            // Never submitted: set aside, never deleted.
            const archived = await dmpsApi.archive(id);
            if (!isCurrentSession(signedIn)) return "kept";
            putRecord(toRecord(archived));
            clear();
            return "archived";
          } catch (err) {
            if (!isCurrentSession(signedIn)) return "kept";
            failWith("planAction.leaveFailed", err);
            return "kept";
          }
        },
      };
    },
    {
      name: storageKey("dmps"),
      storage: jsonStorage,
      // 5: `currentDmpId` became `lastActiveDmpId` (F5 layer 2). The plan
      // open in a tab is never persisted.
      version: 5,
      // Only the plan last opened: the server holds everything else.
      partialize: (state) => ({ lastActiveDmpId: state.lastActiveDmpId }),
      migrate: migrateDmpsState,
      // Whatever is stored, only a well-formed id gets in, and nothing
      // else stored there (an editor field, an open plan) is taken.
      merge: (persisted, current) => ({
        ...current,
        lastActiveDmpId: planIdOrNull(
          (persisted as { lastActiveDmpId?: unknown } | null | undefined)
            ?.lastActiveDmpId,
        ),
      }),
    },
  ),
);

/**
 * Before signing out on purpose: saves every plan while the session can
 * still do it. If something can't be saved, the person decides: stay signed
 * in with the edits on screen, or sign out and drop them (nothing is kept
 * on the device then). True when signing out may go ahead.
 */
export const saveBeforeSignOut = async (confirmDiscard: () => boolean) => {
  const dmps = useDmpStore.getState();
  if (await dmps.flushAll()) return true;
  if (!confirmDiscard()) return false;
  dmps.abandonUnsaved();
  return true;
};

/**
 * Which copy of which plan the editor holds right now: its plan, the open it
 * came from (`openDmp` numbers each; leaving and coming back is a new one),
 * the server revision, and the draft itself. Work computed from the editor
 * and applied later (a confirmation dialog) takes one first, and applies
 * only if `isEditorStampCurrent` still holds (F5 layer 2).
 */
export interface EditorStamp {
  dmpId: string;
  generation: number;
  revision: number;
  draft: DmpDraft;
}

/** The editor's stamp, or null when no plan is open. */
export const editorStamp = (): EditorStamp | null => {
  const state = useDmpStore.getState();
  if (!state.openDmpId) return null;
  return {
    dmpId: state.openDmpId,
    generation: openGeneration,
    revision: state.draftRevision,
    draft: state.draft,
  };
};

/**
 * Whether the editor still holds exactly what `stamp` saw: the same plan,
 * opened the same time (not left and reopened), and the same draft. A newer
 * server copy, a merge or any edit makes a new draft object, so it fails.
 * The revision alone may move on (this tab's own save of that same draft
 * bumps it) without changing what the work was computed from.
 */
export const isEditorStampCurrent = (stamp: EditorStamp): boolean => {
  const state = useDmpStore.getState();
  return (
    state.openDmpId === stamp.dmpId &&
    openGeneration === stamp.generation &&
    state.draft === stamp.draft &&
    state.draftRevision >= stamp.revision
  );
};

/** Edits not yet confirmed by the server, in any plan. */
export const hasUnsavedEdits = () => {
  const state = useDmpStore.getState();
  if (state.openDmpId && state.saveState !== "saved") return true;
  return [...sessions.values()].some(
    (session) =>
      session.busy > 0 || session.timer !== null || !!session.parked?.dirty,
  );
};

// One account's plans never outlive its session in a shared tab. Edits that
// weren't saved yet are kept on this device for the same person (F21): the
// session ending isn't the person choosing to throw them away.
onSessionChange(() => {
  // Whatever was opened, asked or confirmed in the old session is done:
  // late answers (an open, an analysis) don't open anything now.
  openGeneration += 1;
  const owner = sessionOwner;
  sessionOwner = getSessionUserId();
  const state = useDmpStore.getState();
  if (owner) {
    sessions.forEach((session) => {
      const editor = session.parked
        ? session.parked
        : state.openDmpId === session.dmpId
          ? { draft: state.draft, dirty: state.saveState !== "saved" }
          : null;
      if (editor?.dirty && !session.closed)
        keepUnsaved(owner, session.dmpId, {
          draft: editor.draft,
          base: stashBase(session),
          at: Date.now(),
        });
    });
  }
  [...sessions.keys()].forEach(endSession);
  useDmpStore.setState({
    regenerating: {},
    opening: false,
    openError: null,
    heldBack: [],
    tasksGenerated: false,
    conflict: null,
    dmps: [],
    libraryStatus: "idle",
    openDmpId: null,
    lastActiveDmpId: null,
    draft: emptyDraft,
    status: "draft",
    draftRevision: 0,
    saveState: "saved",
    coverage: null,
    provenance: null,
    restoredFrom: null,
  });
});

// Closing or reloading the tab with edits still unsaved asks first (F21).
// The browser can't be relied on to finish a save while the page unloads.
if (typeof window !== "undefined")
  window.addEventListener("beforeunload", (event) => {
    if (!hasUnsavedEdits()) return;
    event.preventDefault();
    event.returnValue = "";
  });
