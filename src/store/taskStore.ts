import { create } from "zustand";
import { tasksApi, type ServerReopenOffer, type TaskInput } from "@/api/tasksApi";
import { ApiError } from "@/api/http";
import { errorText } from "@/api/errorText";
import type { MessageKey } from "@/i18n";
import { useToastStore } from "@/store/toastStore";
import {
  currentSession,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";
import type { Task, TaskChecklistItem, TaskEvidence } from "@/types/task";

/**
 * Tasks, backed by the server. The server decides what each action may do:
 * closing a task needs the evidence its stage requires, completing one moves
 * its output along the lifecycle, a task with recorded work can't be
 * deleted, and a finished task can't be cancelled or stripped of evidence.
 *
 * Small edits (a ticked step, a moved card) show at once and are replaced by
 * the server's copy; if the server refuses, they're rolled back and the
 * reason is shown.
 */

/** What a caller supplies; the server fills in the rest. */
export type NewTask = TaskInput & Pick<Task, "dmp_id" | "title">;

export interface ReopenOffer {
  offer_id: string;
  dmp_id: string;
  created_at: Date;
  items: {
    task_id: string;
    title: string;
    output_title: string;
    /** The status it had before it was cancelled. */
    restore_to: Task["status"];
    /** The output's id, when the offer matched it by id. */
    relink_to: string;
    /** Matched by the output's title (it came back under a new id). */
    relinked: boolean;
  }[];
}

const toOffer = (o: ServerReopenOffer): ReopenOffer => ({
  offer_id: o.offer_id,
  dmp_id: o.dmp_id,
  created_at: new Date(o.created_at),
  items: o.tasks.map((t) => ({
    task_id: t.task_id,
    title: t.title,
    output_title: o.dataset_title,
    restore_to: t.cancelled_from ?? "todo",
    relink_to: o.dataset_id ?? "",
    relinked: o.dataset_id === null,
  })),
});

/**
 * Whether a task carries recorded work (evidence, a ticked step, a
 * completion): such a task can be cancelled, never deleted. The server
 * enforces this; the UI only uses it to offer the right action.
 */
export const hasRecordedWork = (task: Task): boolean =>
  Boolean(task.evidence?.ref?.trim()) ||
  (task.checklist ?? []).some((item) => item.done) ||
  task.status === "done" ||
  Boolean(task.completed_at);

const progressOf = (checklist: TaskChecklistItem[]) =>
  checklist.length === 0
    ? 0
    : Math.round(
        (checklist.filter((i) => i.done).length / checklist.length) * 100,
      );

/**
 * Says a task action failed: the title as a message ({ key }) and the reason
 * through `errorText`, so both read in the chosen language where the app has
 * words for them; the server's own reason is kept as it gave it.
 */
const fail = (title: MessageKey, err: unknown) =>
  useToastStore.getState().toast({
    title: { key: title },
    description: errorText(err).message,
    variant: "destructive",
  });

interface TaskState {
  tasks: Task[];
  /** Plans whose tasks have been loaded this session. */
  loadedFor: Record<string, boolean>;
  /** `GET /tasks?dmp_id=` for each plan, into `tasks`. */
  loadForPlans: (dmpIds: string[]) => Promise<void>;
  addTask: (task: NewTask) => Promise<Task | undefined>;
  addGeneratedTasks: (dmpId: string, tasks: NewTask[]) => Promise<boolean>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  addChecklistItem: (taskId: string, label: string) => Promise<boolean>;
  renameChecklistItem: (taskId: string, itemId: string, label: string) => Promise<boolean>;
  toggleChecklistItem: (taskId: string, itemId: string) => Promise<boolean>;
  removeChecklistItem: (taskId: string, itemId: string) => Promise<boolean>;
  replaceChecklist: (taskId: string, labels: string[]) => Promise<boolean>;
  setEvidence: (taskId: string, evidence: TaskEvidence) => Promise<boolean>;
  clearEvidence: (taskId: string) => Promise<boolean>;
  /** False when the evidence doesn't meet what the task requires. */
  completeTask: (taskId: string) => Promise<boolean>;
  reopenTask: (taskId: string) => Promise<boolean>;
  cancelTask: (taskId: string) => Promise<boolean>;
  /** False when refused: a task with recorded work is cancelled, not deleted. */
  deleteTask: (id: string) => Promise<boolean>;
  /** Swaps untouched AI tasks for a fresh draft; worked-on tasks stay. */
  replaceGeneratedTasks: (
    dmpId: string,
    tasks: NewTask[],
  ) => Promise<{ added: number; removed: number; kept: number } | null>;
  reopenOffers: ReopenOffer[];
  loadReopenOffers: (dmpId: string) => Promise<void>;
  reopenFromOffer: (offerId: string, taskIds: string[]) => Promise<number>;
  dismissReopenOffer: (offerId: string) => Promise<void>;
}

export const useTaskStore = create<TaskState>()((set, get) => {
  /** Each answer is for the person who asked: see `isCurrentSession`. */
  const put = (task: Task) =>
    set((s) => ({
      tasks: s.tasks.some((t) => t.task_id === task.task_id)
        ? s.tasks.map((t) => (t.task_id === task.task_id ? task : t))
        : [...s.tasks, task],
    }));

  /** Shows `optimistic` now, then the server's copy; rolls back on refusal. */
  const change = async (
    taskId: string,
    title: MessageKey,
    request: () => Promise<Task>,
    optimistic?: (task: Task) => Task,
  ) => {
    const before = get().tasks.find((t) => t.task_id === taskId);
    const session = currentSession();
    if (before && optimistic) put(optimistic(before));
    try {
      const saved = await request();
      if (isCurrentSession(session)) put(saved);
      return true;
    } catch (err) {
      if (!isCurrentSession(session)) return false;
      if (before) put(before);
      fail(title, err);
      return false;
    }
  };

  const reloadPlan = async (dmpId: string) => {
    const session = currentSession();
    const fresh = await tasksApi.list({ dmp_id: dmpId });
    if (!isCurrentSession(session)) return;
    set((s) => ({
      tasks: [...s.tasks.filter((t) => t.dmp_id !== dmpId), ...fresh],
      loadedFor: { ...s.loadedFor, [dmpId]: true },
    }));
  };

  return {
    tasks: [],
    loadedFor: {},

    loadForPlans: async (dmpIds) => {
      await Promise.all(dmpIds.map((id) => reloadPlan(id)));
    },

    addTask: async (task) => {
      const session = currentSession();
      try {
        const created = await tasksApi.create(task);
        if (isCurrentSession(session)) put(created);
        return created;
      } catch (err) {
        if (!isCurrentSession(session)) return undefined;
        fail("taskAction.createFailed", err);
        return undefined;
      }
    },

    addGeneratedTasks: async (dmpId, tasks) => {
      // Once someone else signs in, the outcome is dropped quietly: no
      // reload in their name, no notice, and no success for their screen
      // to announce (audit R-2).
      const session = currentSession();
      try {
        await tasksApi.createGenerated(dmpId, "add", tasks);
        if (!isCurrentSession(session)) return false;
        await reloadPlan(dmpId);
        if (!isCurrentSession(session)) return false;
        return true;
      } catch (err) {
        if (!isCurrentSession(session)) return false;
        fail("taskAction.generatedSaveFailed", err);
        return false;
      }
    },

    replaceGeneratedTasks: async (dmpId, tasks) => {
      // As for adding them: once someone else signs in, no reload in their
      // name, no notice, and no counts for their screen to announce.
      const session = currentSession();
      try {
        const result = await tasksApi.createGenerated(dmpId, "replace", tasks);
        if (!isCurrentSession(session)) return null;
        await reloadPlan(dmpId);
        if (!isCurrentSession(session)) return null;
        return {
          added: result.added ?? tasks.length,
          removed: result.removed ?? 0,
          kept: result.kept ?? 0,
        };
      } catch (err) {
        if (!isCurrentSession(session)) return null;
        fail("taskAction.generatedSaveFailed", err);
        return null;
      }
    },

    updateTask: (id, patch) =>
      change(
        id,
        "taskAction.updateFailed",
        () => tasksApi.update(id, patch as TaskInput),
        (t) => ({ ...t, ...patch }) as Task,
      ),

    addChecklistItem: (taskId, label) =>
      change(taskId, "taskAction.stepAddFailed", () =>
        tasksApi.addStep(taskId, label),
      ),

    renameChecklistItem: (taskId, itemId, label) =>
      change(
        taskId,
        "taskAction.stepRenameFailed",
        () => tasksApi.updateStep(taskId, itemId, { label }),
        (t) => ({
          ...t,
          checklist: (t.checklist ?? []).map((i) =>
            i.item_id === itemId ? { ...i, label } : i,
          ),
        }),
      ),

    toggleChecklistItem: (taskId, itemId) => {
      const item = get()
        .tasks.find((t) => t.task_id === taskId)
        ?.checklist?.find((i) => i.item_id === itemId);
      if (!item) return Promise.resolve(false);
      return change(
        taskId,
        "taskAction.stepUpdateFailed",
        () => tasksApi.updateStep(taskId, itemId, { done: !item.done }),
        (t) => {
          const checklist = (t.checklist ?? []).map((i) =>
            i.item_id === itemId ? { ...i, done: !i.done } : i,
          );
          return { ...t, checklist, progress_percent: progressOf(checklist) };
        },
      );
    },

    removeChecklistItem: (taskId, itemId) =>
      change(
        taskId,
        "taskAction.stepRemoveFailed",
        () => tasksApi.removeStep(taskId, itemId),
        (t) => ({
          ...t,
          checklist: (t.checklist ?? []).filter((i) => i.item_id !== itemId),
        }),
      ),

    replaceChecklist: (taskId, labels) =>
      change(taskId, "taskAction.stepsSaveFailed", () =>
        tasksApi.replaceChecklist(taskId, labels),
      ),

    setEvidence: (taskId, evidence) =>
      change(taskId, "taskAction.evidenceAttachFailed", () =>
        tasksApi.setEvidence(taskId, evidence),
      ),

    clearEvidence: (taskId) =>
      change(taskId, "taskAction.evidenceRemoveFailed", () =>
        tasksApi.clearEvidence(taskId),
      ),

    completeTask: async (taskId) => {
      const session = currentSession();
      try {
        const done = await tasksApi.complete(taskId);
        if (isCurrentSession(session)) put(done);
        return true;
      } catch (err) {
        if (!isCurrentSession(session)) return false;
        // Missing evidence is explained by the caller, with what's needed.
        if (!(err instanceof ApiError && err.code === "evidence_required"))
          fail("taskAction.closeFailed", err);
        return false;
      }
    },

    reopenTask: (taskId) =>
      change(taskId, "taskAction.reopenFailed", () => tasksApi.reopen(taskId)),

    cancelTask: (taskId) =>
      change(taskId, "taskAction.cancelFailed", () => tasksApi.cancel(taskId)),

    deleteTask: async (id) => {
      const session = currentSession();
      try {
        await tasksApi.remove(id);
        // Done for its owner; the list on screen is someone else's now.
        if (!isCurrentSession(session)) return false;
        set((s) => ({ tasks: s.tasks.filter((t) => t.task_id !== id) }));
        return true;
      } catch (err) {
        if (!isCurrentSession(session)) return false;
        fail(
          err instanceof ApiError && err.code === "task_has_recorded_work"
            ? "taskAction.hasRecordedWork"
            : "taskAction.deleteFailed",
          err,
        );
        return false;
      }
    },

    reopenOffers: [],

    loadReopenOffers: async (dmpId) => {
      const session = currentSession();
      try {
        const offers = (await tasksApi.reopenOffers(dmpId)).map(toOffer);
        if (!isCurrentSession(session)) return;
        set((s) => ({
          reopenOffers: [
            ...s.reopenOffers.filter((o) => o.dmp_id !== dmpId),
            ...offers,
          ],
        }));
      } catch (err) {
        if (!isCurrentSession(session)) return;
        fail("taskAction.offersLoadFailed", err);
      }
    },

    reopenFromOffer: async (offerId, taskIds) => {
      const offer = get().reopenOffers.find((o) => o.offer_id === offerId);
      const session = currentSession();
      try {
        const result = await tasksApi.acceptOffer(offerId, taskIds);
        // As for generated tasks: no reload in the next person's name.
        if (!isCurrentSession(session)) return 0;
        set((s) => ({
          reopenOffers: s.reopenOffers.filter((o) => o.offer_id !== offerId),
        }));
        if (offer) await reloadPlan(offer.dmp_id);
        if (!isCurrentSession(session)) return 0;
        return result.reopened ?? taskIds.length;
      } catch (err) {
        if (!isCurrentSession(session)) return 0;
        fail("taskAction.offerReopenFailed", err);
        return 0;
      }
    },

    dismissReopenOffer: async (offerId) => {
      const session = currentSession();
      try {
        await tasksApi.dismissOffer(offerId);
        if (!isCurrentSession(session)) return;
        set((s) => ({
          reopenOffers: s.reopenOffers.filter((o) => o.offer_id !== offerId),
        }));
      } catch (err) {
        if (!isCurrentSession(session)) return;
        fail("taskAction.offerDismissFailed", err);
      }
    },
  };
});

onSessionChange(() =>
  useTaskStore.setState({ tasks: [], loadedFor: {}, reopenOffers: [] }),
);
