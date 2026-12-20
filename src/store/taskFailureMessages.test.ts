import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tasksApi } from "@/api/tasksApi";
import { ApiError } from "@/api/http";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";
import type { Task } from "@/types/task";
import { setSessionUserId } from "@/config/current-user";

/**
 * F11 phase 2B: when a task action fails, the toast is a message in the
 * chosen language, with the reason the error gave. What each action returns,
 * when it toasts and what it rolls back are as before (the store still owns
 * these notices: F17 is not done here).
 */

const task = {
  task_id: "t1",
  dmp_id: "dmp-1",
  title: "Clean the data",
  checklist: [{ item_id: "i1", label: "Step one", done: false }],
} as unknown as Task;

const store = () => useTaskStore.getState();
const toasts = () => useToastStore.getState().toasts;
const reason = "The server refused it.";
const refused = (code = "conflict") =>
  new ApiError({ status: 409, code, message: reason });
const offline = () =>
  new ApiError({
    status: 0,
    code: "network",
    message: "The connection dropped. Check your connection and try again.",
  });

type Api = keyof typeof tasksApi;
/** An action made to fail through `api`: what it's called with, and returns then. */
const cases: {
  name: string;
  api: Api;
  key: string;
  english: string;
  run: () => Promise<unknown>;
  returns: unknown;
}[] = [
  {
    name: "addTask",
    api: "create",
    key: "taskAction.createFailed",
    english: "The task wasn't created",
    run: () => store().addTask({ dmp_id: "dmp-1", title: "x" } as never),
    returns: undefined,
  },
  {
    name: "addGeneratedTasks",
    api: "createGenerated",
    key: "taskAction.generatedSaveFailed",
    english: "The tasks weren't saved",
    run: () => store().addGeneratedTasks("dmp-1", []),
    returns: false,
  },
  {
    name: "replaceGeneratedTasks",
    api: "createGenerated",
    key: "taskAction.generatedSaveFailed",
    english: "The tasks weren't saved",
    run: () => store().replaceGeneratedTasks("dmp-1", []),
    returns: null,
  },
  {
    name: "updateTask",
    api: "update",
    key: "taskAction.updateFailed",
    english: "The task wasn't updated",
    run: () => store().updateTask("t1", { title: "y" }),
    returns: false,
  },
  {
    name: "addChecklistItem",
    api: "addStep",
    key: "taskAction.stepAddFailed",
    english: "The step wasn't added",
    run: () => store().addChecklistItem("t1", "Step two"),
    returns: false,
  },
  {
    name: "renameChecklistItem",
    api: "updateStep",
    key: "taskAction.stepRenameFailed",
    english: "The step wasn't renamed",
    run: () => store().renameChecklistItem("t1", "i1", "Renamed"),
    returns: false,
  },
  {
    name: "toggleChecklistItem",
    api: "updateStep",
    key: "taskAction.stepUpdateFailed",
    english: "The step wasn't updated",
    run: () => store().toggleChecklistItem("t1", "i1"),
    returns: false,
  },
  {
    name: "removeChecklistItem",
    api: "removeStep",
    key: "taskAction.stepRemoveFailed",
    english: "The step wasn't removed",
    run: () => store().removeChecklistItem("t1", "i1"),
    returns: false,
  },
  {
    name: "replaceChecklist",
    api: "replaceChecklist",
    key: "taskAction.stepsSaveFailed",
    english: "The steps weren't saved",
    run: () => store().replaceChecklist("t1", ["a"]),
    returns: false,
  },
  {
    name: "setEvidence",
    api: "setEvidence",
    key: "taskAction.evidenceAttachFailed",
    english: "The evidence wasn't attached",
    run: () =>
      store().setEvidence("t1", {
        type: "link",
        ref: "https://x.org",
      } as never),
    returns: false,
  },
  {
    name: "clearEvidence",
    api: "clearEvidence",
    key: "taskAction.evidenceRemoveFailed",
    english: "The evidence wasn't removed",
    run: () => store().clearEvidence("t1"),
    returns: false,
  },
  {
    name: "completeTask",
    api: "complete",
    key: "taskAction.closeFailed",
    english: "The task wasn't closed",
    run: () => store().completeTask("t1"),
    returns: false,
  },
  {
    name: "reopenTask",
    api: "reopen",
    key: "taskAction.reopenFailed",
    english: "The task wasn't reopened",
    run: () => store().reopenTask("t1"),
    returns: false,
  },
  {
    name: "cancelTask",
    api: "cancel",
    key: "taskAction.cancelFailed",
    english: "The task wasn't cancelled",
    run: () => store().cancelTask("t1"),
    returns: false,
  },
  {
    name: "deleteTask",
    api: "remove",
    key: "taskAction.deleteFailed",
    english: "The task wasn't deleted",
    run: () => store().deleteTask("t1"),
    returns: false,
  },
  {
    name: "loadReopenOffers",
    api: "reopenOffers",
    key: "taskAction.offersLoadFailed",
    english: "Couldn't load tasks to reopen",
    run: () => store().loadReopenOffers("dmp-1"),
    returns: undefined,
  },
  {
    name: "reopenFromOffer",
    api: "acceptOffer",
    key: "taskAction.offerReopenFailed",
    english: "The tasks weren't reopened",
    run: () => store().reopenFromOffer("o1", ["t1"]),
    returns: 0,
  },
  {
    name: "dismissReopenOffer",
    api: "dismissOffer",
    key: "taskAction.offerDismissFailed",
    english: "Couldn't dismiss it",
    run: () => store().dismissReopenOffer("o1"),
    returns: undefined,
  },
];

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  useTaskStore.setState({ tasks: [task], reopenOffers: [] });
});
afterEach(() => vi.restoreAllMocks());

const failing = (api: Api, err: unknown) =>
  vi.spyOn(tasksApi, api as never).mockRejectedValue(err as never);

for (const c of cases) {
  describe(`${c.name} failing`, () => {
    it("returns what it did before, and toasts once", async () => {
      failing(c.api, refused());
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      expect(await c.run()).toBe(c.returns);
      expect(toast).toHaveBeenCalledOnce();
    });

    it("toasts a message, with the server's reason as it gave it", async () => {
      failing(c.api, refused());
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await c.run();
      expect(toast.mock.calls[0][0]).toEqual({
        title: { key: c.key },
        description: reason,
        variant: "destructive",
      });
    });

    it("says the same in English as before, and in Thai when chosen", async () => {
      failing(c.api, refused());
      await c.run();
      expect(toasts().map((t) => [t.title, t.description])).toEqual([
        [c.english, reason],
      ]);
      expect(translate(c.key as MessageKey)).toBe(c.english);
      useLocaleStore.setState({ locale: "th" });
      expect(translate(c.key as MessageKey)).toMatch(/[\u0E00-\u0E7F]/);
    });

    it("a connection failure: the app's own message for it", async () => {
      failing(c.api, offline());
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await c.run();
      expect(toast.mock.calls[0][0].description).toEqual({
        key: "error.network",
      });
    });

    it("a failure with no words: the general message", async () => {
      failing(c.api, "boom");
      await c.run();
      expect(toasts()[0].messages?.description).toEqual({
        key: "error.unknown",
      });
      expect(toasts()[0].description).toBe("Please try again.");
    });
  });
}

describe("the special cases kept as they were", () => {
  it("deleting a task with recorded work: its own title, the server's reason under it", async () => {
    failing("remove", refused("task_has_recorded_work"));
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    expect(await store().deleteTask("t1")).toBe(false);
    expect(toast.mock.calls[0][0]).toEqual({
      title: { key: "taskAction.hasRecordedWork" },
      description: reason,
      variant: "destructive",
    });
    expect(toasts()[0].title).toBe("This task has recorded work");
  });

  it("closing a task that needs evidence: no toast (its caller explains), false", async () => {
    failing("complete", refused("evidence_required"));
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    expect(await store().completeTask("t1")).toBe(false);
    expect(toast).not.toHaveBeenCalled();
  });

  it("a change refused after someone else signed in: nothing said to them (as before)", async () => {
    setSessionUserId("u1");
    let refuse!: (err: unknown) => void;
    vi.spyOn(tasksApi, "update").mockReturnValueOnce(
      new Promise<never>((_, reject) => (refuse = reject)),
    );
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    const updating = store().updateTask("t1", { title: "y" });
    setSessionUserId("u2");
    refuse(refused());
    expect(await updating).toBe(false);
    expect(toast).not.toHaveBeenCalled();
    setSessionUserId(null);
  });

  it("a refused change still rolls the task back", async () => {
    failing("update", refused());
    await store().updateTask("t1", { title: "Optimistic" });
    expect(store().tasks[0].title).toBe("Clean the data");
  });
});
