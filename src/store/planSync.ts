import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isStopped, RequestError } from "@/api/backend/http";
import {
  planApi,
  projectApi,
  remoteFiles,
  type RemotePlan,
} from "@/api/backend/resources";
import { useAiThread } from "@/store/aiThread";
import {
  buildDmpList,
  draftHasContent,
  summariseDraft,
  useDmpStore,
  type DmpRecord,
} from "@/store/dmpStore";
import { jsonStorage, storageKey } from "@/store/persist";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import type { DmpDraft } from "@/types/dmp";
import type { User } from "@/types/user";

/**
 * Keeps plans on the server while the editor goes on working against its own
 * store. Every edit lands locally first; this notices and saves it a moment
 * later. What hasn't been saved yet is remembered across a reload, so losing
 * the connection never loses the edit.
 */

export type SaveState =
  | { kind: "saving" }
  | { kind: "saved" }
  /** Not reachable; it will be tried again. */
  | { kind: "offline" }
  /** The server won't take a value as it stands. */
  | { kind: "refused"; message: string }
  /** Changed somewhere else since this copy was read. */
  | { kind: "conflict" };

interface PlanSyncState {
  /** Whose work this browser is holding. */
  ownerId: string | null;
  /** Plans the server knows, by id: the revision last read, and unsaved edits. */
  plans: Record<string, { revision: number; dirty: boolean }>;
  saves: Record<string, SaveState>;
}

export const usePlanSync = create<PlanSyncState>()(
  persist((): PlanSyncState => ({ ownerId: null, plans: {}, saves: {} }), {
    name: storageKey("plan-sync"),
    storage: jsonStorage,
    partialize: ({ ownerId, plans }) => ({ ownerId, plans }) as PlanSyncState,
  }),
);

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;

/** The draft each plan had when it was last read from, or saved to, the server. */
const synced = new Map<string, DmpDraft>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const running = new Map<string, Promise<void>>();
const elsewhere = new Map<string, { draft: DmpDraft; revision: number }>();
let paused = false;

const setSave = (id: string, save: SaveState) =>
  usePlanSync.setState((s) => ({ saves: { ...s.saves, [id]: save } }));

const setPlan = (id: string, plan: { revision: number; dirty: boolean }) =>
  usePlanSync.setState((s) => ({ plans: { ...s.plans, [id]: plan } }));

const library = () =>
  buildDmpList({ ...useDmpStore.getState(), includeArchived: true });

const recordOf = (id: string) => library().find((d) => d.dmp_id === id);

const isUnsaved = (record: DmpRecord) =>
  record.status === "draft" &&
  draftHasContent(record.draft) &&
  synced.get(record.dmp_id) !== record.draft;

const schedule = (id: string, delay = SAVE_DELAY) => {
  clearTimeout(timers.get(id));
  timers.set(
    id,
    setTimeout(() => void savePlan(id), delay),
  );
};

/** A plan begun in this browser takes the id the server gives it. */
const renamePlan = (from: string, to: string) => {
  useDmpStore.setState((s) => ({
    currentDmpId: s.currentDmpId === from ? to : s.currentDmpId,
    dmps: s.dmps.map((d) => (d.dmp_id === from ? { ...d, dmp_id: to } : d)),
  }));
  useAiThread.getState().adopt(from, to);
};

const FIELD_NAMES: Record<string, string> = {
  contributor: "Contributor",
  dataset: "Research output",
  cost: "Cost",
};

/** "/draft/contributor/0/email" as "Contributor 1, email". */
const fieldName = (param = "") => {
  const [list, ...rest] = param.replace(/^\/draft\//, "").split("/");
  const place = [FIELD_NAMES[list] ?? list, ...rest]
    .map((part) => (/^\d+$/.test(part) ? String(Number(part) + 1) : part))
    .join(" ")
    .replace(/_/g, " ");
  return place || "A field";
};

const saveOnce = async (id: string) => {
  const record = recordOf(id);
  if (!record || record.archived_at || !isUnsaved(record)) return;
  if (elsewhere.has(id)) return;
  setSave(id, { kind: "saving" });

  let target = id;
  try {
    if (!usePlanSync.getState().plans[id]) {
      const made = await planApi.create(record.draft.project_id);
      target = made.dmp_id;
      setPlan(target, { revision: made.draft_revision ?? 0, dirty: true });
      // Still this save: the next one, under either id, waits for it.
      const work = running.get(id);
      if (work) running.set(target, work);
      renamePlan(id, target);
      setSave(target, { kind: "saving" });
    }
    // Anything typed while the plan was being made goes in this save too.
    const draft = recordOf(target)?.draft ?? record.draft;
    const { revision } = usePlanSync.getState().plans[target];
    const saved = await planApi.saveDraft(target, revision, draft);
    synced.set(target, draft);
    const latest = recordOf(target);
    const more = latest !== undefined && isUnsaved(latest);
    setPlan(target, { revision: saved.draft_revision, dirty: more });
    setSave(target, { kind: more ? "saving" : "saved" });
    if (more) schedule(target);
  } catch (err) {
    if (isStopped(err)) return;
    const refused = err instanceof RequestError ? err : undefined;
    if (refused?.code === "draft_conflict") {
      elsewhere.set(target, {
        draft: refused.extra.draft as DmpDraft,
        revision: refused.extra.draft_revision as number,
      });
      setSave(target, { kind: "conflict" });
    } else if (refused?.status === 400) {
      setSave(target, {
        kind: "refused",
        message: `${fieldName(refused.param)}: ${refused.message}`,
      });
    } else if (refused && refused.status >= 401 && refused.status < 500) {
      setSave(target, { kind: "refused", message: refused.message });
    } else {
      setSave(target, { kind: "offline" });
      schedule(target, RETRY_DELAY);
    }
  }
};

/** Saves one plan now. One save per plan at a time, in order. */
export const savePlan = (id: string): Promise<void> => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const work = (running.get(id) ?? Promise.resolve()).then(() => saveOnce(id));
  running.set(id, work);
  return work;
};

/** An archived plan can't be edited, so its last edits go up first. */
const saveBeforeArchiving = async (record: DmpRecord) => {
  const id = record.dmp_id;
  if (!isUnsaved(record) || elsewhere.has(id)) return;
  const { revision } = usePlanSync.getState().plans[id];
  try {
    const saved = await planApi.saveDraft(id, revision, record.draft);
    synced.set(id, record.draft);
    setPlan(id, { revision: saved.draft_revision, dirty: false });
  } catch (err) {
    // A half-typed value shouldn't stop someone setting the plan aside.
    if (!(err instanceof RequestError && err.status === 400)) throw err;
  }
};

const changeArchived = async (record: DmpRecord) => {
  const archived = Boolean(record.archived_at);
  const id = record.dmp_id;
  try {
    await running.get(id);
    if (!usePlanSync.getState().plans[id]) return;
    if (archived) await saveBeforeArchiving(record);
    await (archived ? planApi.archive(id) : planApi.unarchive(id));
  } catch (err) {
    paused = true;
    useDmpStore.setState((s) => ({
      dmps: s.dmps.map((d) =>
        d.dmp_id === id
          ? { ...d, archived_at: archived ? undefined : record.updated_at }
          : d,
      ),
    }));
    paused = false;
    useToastStore.getState().toast({
      title: archived ? "Couldn't archive the plan" : "Couldn't restore it",
      description: err instanceof Error ? err.message : undefined,
      variant: "destructive",
    });
  }
};

/** Watches the editor's store. Call once, at startup. */
export const installPlanSync = () =>
  useDmpStore.subscribe((state, before) => {
    if (paused || !usePlanSync.getState().ownerId) return;
    if (state.dmps !== before.dmps)
      state.dmps.forEach((record) => {
        const old = before.dmps.find((d) => d.dmp_id === record.dmp_id);
        if (old && Boolean(old.archived_at) !== Boolean(record.archived_at))
          void changeArchived(record);
      });
    if (state.draft === before.draft && state.dmps === before.dmps) return;
    library().forEach((record) => {
      const id = record.dmp_id;
      if (record.archived_at || !isUnsaved(record) || elsewhere.has(id)) return;
      const plan = usePlanSync.getState().plans[id];
      if (plan && !plan.dirty) setPlan(id, { ...plan, dirty: true });
      if (state.draft !== before.draft || !timers.has(id)) {
        setSave(id, { kind: "saving" });
        schedule(id);
      }
    });
  });

/** After a conflict: keep this copy, or take the one from elsewhere. */
export const resolveConflict = (id: string, keep: "mine" | "theirs") => {
  const other = elsewhere.get(id);
  if (!other) return;
  elsewhere.delete(id);
  setPlan(id, { revision: other.revision, dirty: keep === "mine" });
  if (keep === "mine") {
    void savePlan(id);
    return;
  }
  synced.set(id, other.draft);
  useDmpStore.setState((s) => ({
    ...(s.currentDmpId === id ? { draft: other.draft, provenance: null } : {}),
    dmps: s.dmps.map((d) =>
      d.dmp_id === id
        ? { ...d, draft: other.draft, ...summariseDraft(other.draft) }
        : d,
    ),
  }));
  setSave(id, { kind: "saved" });
};

/** Saves everything outstanding; false when something couldn't be. */
export const saveEverything = async (): Promise<boolean> => {
  const unsaved = () => library().filter((d) => !d.archived_at && isUnsaved(d));
  await Promise.all(unsaved().map((d) => savePlan(d.dmp_id)));
  return unsaved().length === 0;
};

const recordFrom = (plan: RemotePlan): DmpRecord => {
  const draft: DmpDraft = {
    ...plan.draft,
    project_id: plan.project_id ?? undefined,
  };
  return {
    dmp_id: plan.dmp_id,
    status: plan.status,
    created_at: plan.created_at,
    updated_at: plan.updated_at,
    archived_at: plan.archived_at ?? undefined,
    plan_mode: plan.plan_mode ?? undefined,
    tasks_generated: false,
    draft,
    versions: [],
    ...summariseDraft(draft),
  };
};

const EMPTY_EDITOR = {
  draft: {},
  currentDmpId: null,
  status: "draft" as const,
  coverage: null,
  provenance: null,
  aiGenerated: false,
  tasksGenerated: false,
  restoredFrom: null,
};

/** Drops this browser's copy of somebody's work. */
export const forgetLocalWork = () => {
  timers.forEach((timer) => clearTimeout(timer));
  timers.clear();
  synced.clear();
  elsewhere.clear();
  usePlanSync.setState({ ownerId: null, plans: {}, saves: {} });
  useDmpStore.setState({ ...EMPTY_EDITOR, dmps: [] });
  useProjectStore.setState({
    projects: [],
    files: [],
    members: [],
    users: [],
    currentProjectId: null,
  });
};

/** Loads a person's projects, files and plans, keeping edits not yet saved. */
export const loadWork = async (user: User): Promise<void> => {
  const userId = user.user_id as string;
  if (usePlanSync.getState().ownerId !== userId) forgetLocalWork();
  usePlanSync.setState({ ownerId: userId });
  useProjectStore.setState({ users: [user] });
  // Reviewing isn't connected yet, so a reviewer has no plans to load.
  if (user.role !== "researcher") return;

  const projects = await projectApi.list();
  const files = (
    await Promise.all(
      projects.map((p) => remoteFiles.list(p.project_id as string)),
    )
  ).flat();
  const pages = await Promise.all([planApi.list(false), planApi.list(true)]);
  const listed = pages.flatMap((page) => page.data);
  const drafts = listed.filter((plan) => plan.status === "draft");
  const remote = await Promise.all(drafts.map((p) => planApi.get(p.dmp_id)));

  useProjectStore.setState({
    projects,
    files,
    members: projects.map((p) => ({
      project_id: p.project_id as string,
      user_id: userId,
      project_role: "researcher",
    })),
  });

  const { plans } = usePlanSync.getState();
  const local = library();
  const known = new Set(remote.map((p) => p.dmp_id));
  const records = remote.map((plan) => {
    const record = recordFrom(plan);
    const mine = local.find((d) => d.dmp_id === plan.dmp_id);
    if (plans[plan.dmp_id]?.dirty && mine) return { ...record, ...mine };
    synced.set(plan.dmp_id, record.draft);
    setPlan(plan.dmp_id, {
      revision: plan.draft_revision ?? 0,
      dirty: false,
    });
    return record;
  });
  // Begun here and never sent: the server has yet to hear of these.
  const unsent = local.filter(
    (d) => !known.has(d.dmp_id) && !plans[d.dmp_id] && isUnsaved(d),
  );
  const dmps = [...unsent, ...records];

  paused = true;
  useDmpStore.setState((s) => {
    const open = dmps.find((d) => d.dmp_id === s.currentDmpId);
    return {
      dmps,
      ...(open && !open.archived_at
        ? {
            draft: open.draft,
            status: open.status,
            draftCreatedAt: open.created_at,
            draftUpdatedAt: open.updated_at,
          }
        : EMPTY_EDITOR),
    };
  });
  paused = false;
  dmps
    .filter((d) => !d.archived_at && isUnsaved(d))
    .forEach((d) => schedule(d.dmp_id, 0));

  const hidden = listed.length - drafts.length;
  if (hidden > 0 || pages.some((page) => page.has_more))
    useToastStore.getState().toast({
      title: "Some plans aren't shown",
      description:
        hidden > 0
          ? `${hidden} submitted or approved plan${hidden === 1 ? " is" : "s are"} safe on the server, but this screen only opens drafts so far.`
          : "Only your 100 most recent plans are listed.",
    });
};

export const adoptServerPlan = async (dmpId: string) => {
  const plan = await planApi.get(dmpId);
  setPlan(dmpId, { revision: plan.draft_revision ?? 0, dirty: true });
};
