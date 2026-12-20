import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11 phase 2A: when restoring, approving, sending back, starting or leaving
 * a plan fails, the toast is a message in the chosen language, with the
 * reason the error gave. What each action returns, and when it toasts, is
 * as before (the store still owns these notices: F17 is not done here).
 */

const plan = (dmp_id: string): ServerDmp =>
  ({
    object: "dmp",
    dmp_id,
    project_id: "p1",
    title: "Plan A",
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title: "Plan A" },
    draft_revision: 1,
    versions: [],
  }) as ServerDmp;

const approver = { position: "committee" } as never;
const store = () => useDmpStore.getState();
const toasts = () => useToastStore.getState().toasts;
const refused = () =>
  new ApiError({
    status: 409,
    code: "plan_locked",
    message: "The plan is locked by its reviewer.",
  });
const offline = () =>
  new ApiError({
    status: 0,
    code: "network",
    message: "The connection dropped. Check your connection and try again.",
  });

/** Each action made to fail with `err`, and what it returns then. */
const actions: {
  name: string;
  key: string;
  english: string;
  fail: (err: unknown) => Promise<unknown>;
  returns: unknown;
}[] = [
  {
    name: "unarchiveDmp",
    key: "planAction.unarchiveFailed",
    english: "Couldn't restore the plan",
    fail: (err) => {
      vi.spyOn(dmpsApi, "unarchive").mockRejectedValueOnce(err);
      return store().unarchiveDmp("dmp-1");
    },
    returns: false,
  },
  {
    name: "approveDmp",
    key: "planAction.approveFailed",
    english: "The plan wasn't approved",
    fail: (err) => {
      vi.spyOn(dmpsApi, "get").mockRejectedValueOnce(err);
      return store().approveDmp("dmp-1", approver, "ok");
    },
    returns: false,
  },
  {
    name: "returnDmp",
    key: "planAction.returnFailed",
    english: "The plan wasn't sent back",
    fail: (err) => {
      vi.spyOn(dmpsApi, "get").mockRejectedValueOnce(err);
      return store().returnDmp("dmp-1", approver, "needs work");
    },
    returns: false,
  },
  {
    name: "startManual",
    key: "planAction.startFailed",
    english: "Couldn't start a new plan",
    fail: (err) => {
      vi.spyOn(dmpsApi, "create").mockRejectedValueOnce(err);
      return store().startManual("p1");
    },
    returns: undefined,
  },
  {
    name: "closeDraft",
    key: "planAction.leaveFailed",
    english: "Couldn't leave the plan",
    fail: (err) => {
      useDmpStore.setState({ openDmpId: "dmp-1", draft: { title: "Plan A" } });
      vi.spyOn(dmpsApi, "archive").mockRejectedValueOnce(err);
      return store().closeDraft("dmp-1");
    },
    returns: "kept",
  },
];

beforeEach(() => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState({
    openDmpId: null,
    dmps: [],
    draft: {},
    opening: false,
    openError: null,
  });
  vi.spyOn(dmpsApi, "get").mockResolvedValue(plan("dmp-1"));
});
afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null });
  vi.restoreAllMocks();
});

for (const a of actions) {
  describe(`${a.name} failing`, () => {
    it("returns what it did before, and toasts once", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      expect(await a.fail(refused())).toBe(a.returns);
      expect(toast).toHaveBeenCalledOnce();
    });

    it("toasts a message, with the server's reason as it gave it", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await a.fail(refused());
      expect(toast.mock.calls[0][0]).toEqual({
        title: { key: a.key },
        description: "The plan is locked by its reviewer.",
        variant: "destructive",
      });
    });

    it("says the same in English as before, and in Thai when chosen", async () => {
      await a.fail(refused());
      expect(toasts().map((t) => [t.title, t.description])).toEqual([
        [a.english, "The plan is locked by its reviewer."],
      ]);
      expect(translate(a.key as MessageKey)).toBe(a.english);
      useLocaleStore.setState({ locale: "th" });
      const thai = translate(a.key as MessageKey);
      expect(thai).not.toBe(a.english);
      expect(thai).toMatch(/[\u0E00-\u0E7F]/);
    });

    it("a connection failure: the app's own message for it, the error kept", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await a.fail(offline());
      expect(toast.mock.calls[0][0].description).toEqual({
        key: "error.network",
      });
    });

    it("a failure with no words: the general message", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await a.fail("boom");
      expect(toast.mock.calls[0][0].description).toEqual({
        key: "error.unknown",
      });
      expect(toasts()[0].description).toBe("Please try again.");
    });
  });
}
