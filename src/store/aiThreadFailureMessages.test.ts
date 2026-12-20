import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiThreadApi } from "@/api/aiThreadApi";
import { ApiError } from "@/api/http";
import { useAiThread, type ThreadTurn } from "@/store/aiThread";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11 phase 3: the AI thread's own failures (loading it, saving a decision,
 * moving or clearing it) toast a message in the chosen language, with the
 * reason the error gave. When they toast, and what the thread keeps, are as
 * before.
 */

const reason = "The server refused it.";
const refused = () =>
  new ApiError({ status: 500, code: "internal", message: reason });
const thread = () => useAiThread.getState();
const toasts = () => useToastStore.getState().toasts;

const decidedTurn = (): ThreadTurn => ({
  id: "e1",
  kind: "assistant",
  text: "Here's a change",
  at: new Date(),
  proposals: [
    {
      id: "p1",
      kind: "field",
      label: "Description",
      before: "a",
      after: "b",
      value: "b",
      beforeValue: "a",
      path: "description",
      needsHumanConfirm: false,
      status: "pending",
    },
  ],
});

type Case = {
  name: string;
  key: string;
  english: string;
  fail: (err: unknown) => unknown;
};
const cases: Case[] = [
  {
    name: "load",
    key: "aiThread.loadFailed",
    english: "Couldn't load the AI history",
    fail: (err) => {
      vi.spyOn(aiThreadApi, "list").mockRejectedValueOnce(err);
      return thread().load("dmp-1");
    },
  },
  {
    name: "reload",
    key: "aiThread.loadFailed",
    english: "Couldn't load the AI history",
    fail: (err) => {
      vi.spyOn(aiThreadApi, "list").mockRejectedValueOnce(err);
      return thread().reload("dmp-1");
    },
  },
  {
    name: "loadEarlier",
    key: "aiThread.loadEarlierFailed",
    english: "Couldn't load earlier entries",
    fail: (err) => {
      useAiThread.setState({
        paging: {
          "dmp-1": { loaded: true, loading: false, hasMore: true },
        } as never,
        raw: { "dmp-1": [{ entry_id: "e0" }] } as never,
      });
      vi.spyOn(aiThreadApi, "list").mockRejectedValueOnce(err);
      return thread().loadEarlier("dmp-1");
    },
  },
  {
    name: "updateEntry",
    key: "aiThread.decideFailed",
    english: "Couldn't save your decision",
    fail: (err) => {
      useAiThread.setState({ threads: { "dmp-1": [decidedTurn()] } });
      vi.spyOn(aiThreadApi, "decide").mockRejectedValueOnce(err);
      thread().updateEntry("dmp-1", "e1", (e) => ({
        ...(e as ThreadTurn),
        proposals: (e as ThreadTurn).proposals!.map((p) => ({
          ...p,
          status: "accepted" as const,
        })),
      }));
    },
  },
  {
    name: "adopt",
    key: "aiThread.moveFailed",
    english: "Couldn't move the conversation",
    fail: (err) => {
      vi.spyOn(aiThreadApi, "adopt").mockRejectedValueOnce(err);
      thread().adopt("unscoped", "dmp-1");
    },
  },
  {
    name: "clear",
    key: "aiThread.clearFailed",
    english: "Couldn't clear the conversation",
    fail: (err) => {
      vi.spyOn(aiThreadApi, "clear").mockRejectedValueOnce(err);
      thread().clear("dmp-1");
    },
  },
];

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  useAiThread.setState({
    threads: {},
    raw: {},
    paging: {},
    decided: {},
    adoptions: [],
  });
});
afterEach(() => vi.restoreAllMocks());

for (const c of cases) {
  describe(`${c.name} failing`, () => {
    it("toasts once: a message, with the server's reason as it gave it", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await c.fail(refused());
      await vi.waitFor(() => expect(toast).toHaveBeenCalled());
      expect(toast).toHaveBeenCalledOnce();
      expect(toast.mock.calls[0][0]).toEqual({
        title: { key: c.key },
        description: reason,
        variant: "destructive",
      });
    });

    it("says the same in English as before, and in Thai when chosen", async () => {
      await c.fail(refused());
      await vi.waitFor(() => expect(toasts()).toHaveLength(1));
      expect(toasts()[0].title).toBe(c.english);
      expect(translate(c.key as MessageKey)).toBe(c.english);
      useLocaleStore.setState({ locale: "th" });
      expect(translate(c.key as MessageKey)).toMatch(/[\u0E00-\u0E7F]/);
    });

    it("a connection failure: the app's own message for it", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await c.fail(
        new ApiError({ status: 0, code: "network", message: "dropped" }),
      );
      await vi.waitFor(() => expect(toast).toHaveBeenCalled());
      expect(toast.mock.calls[0][0].description).toEqual({
        key: "error.network",
      });
    });

    it("a failure that isn't an error: no reason under it, as before", async () => {
      const toast = vi.spyOn(useToastStore.getState(), "toast");
      await c.fail("boom");
      await vi.waitFor(() => expect(toast).toHaveBeenCalled());
      expect(toast.mock.calls[0][0].description).toBeUndefined();
    });
  });
}
