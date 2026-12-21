import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiThreadApi } from "@/api/aiThreadApi";
import { dmpsApi } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { tasksApi } from "@/api/tasksApi";
import { useAiThread } from "@/store/aiThread";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { useTaskStore } from "@/store/taskStore";
import { toastForSession, useToastStore } from "@/store/toastStore";

/**
 * A notice is for the person who was signed in when it was asked for. None
 * on screen outlives their session, and none arrives after it: each store
 * case starts something as u1, holds the server's answer, signs u2 in, then
 * lets it arrive. Its control does the same with no change of person, so a
 * case can't pass by never reaching the notice.
 */

const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const signIn = (userId: string | null) =>
  useAuthStore.setState({
    userId,
    user: userId
      ? ({
          user_id: userId,
          role: "researcher",
          name: userId,
          surname: "",
        } as never)
      : null,
  });
const switchToU2 = () => {
  signIn(null);
  signIn("u2");
};
const titles = () => useToastStore.getState().toasts.map((t) => t.title);
const refused = () =>
  new ApiError({ status: 500, code: "internal", message: "The disk is full." });

beforeEach(() => {
  localStorage.clear();
  signIn("u1");
  useToastStore.setState({ toasts: [] });
});
afterEach(() => {
  useDmpStore.getState().abandonUnsaved();
  signIn(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("notices already on screen", () => {
  it("are gone, their buttons with them, when the next person signs in", () => {
    useToastStore.getState().toast({ title: "u1's notice" });
    useToastStore.getState().toast({
      title: "u1's failure",
      action: { label: "Try again", onClick: vi.fn() },
    });
    switchToU2();
    expect(useToastStore.getState().toasts).toEqual([]);
  });

  it("go when another person takes over directly", () => {
    useToastStore.getState().toast({ title: "u1's notice" });
    signIn("u2");
    expect(titles()).toEqual([]);
  });

  it("stay when the same person's details are only read again", () => {
    useToastStore.getState().toast({ title: "Profile saved" });
    signIn("u1");
    expect(titles()).toEqual(["Profile saved"]);
  });

  it("the old notice's timer running out leaves the next person's notices alone", () => {
    vi.useFakeTimers();
    useToastStore.getState().toast({ title: "u1's notice" });
    vi.advanceTimersByTime(3000);
    switchToU2();
    useToastStore.getState().toast({ title: "u2's notice" });
    vi.advanceTimersByTime(3500);
    expect(titles()).toEqual(["u2's notice"]);
    vi.advanceTimersByTime(3000);
    expect(titles()).toEqual([]);
  });
});

describe("toastForSession", () => {
  it("shows the notice, as sent, while the same person is signed in", () => {
    const sent = vi.spyOn(useToastStore.getState(), "toast");
    const input = { title: "Done", variant: "destructive" as const };
    toastForSession()(input);
    expect(titles()).toEqual(["Done"]);
    expect(sent.mock.calls).toEqual([[input]]);
  });

  it("drops it once someone else is signed in", () => {
    const toast = toastForSession();
    switchToU2();
    toast({ title: "u1's result" });
    expect(titles()).toEqual([]);
  });

  it("drops it when the same person signed out and in again: their screen started over", () => {
    const toast = toastForSession();
    signIn(null);
    signIn("u1");
    toast({ title: "from before" });
    expect(titles()).toEqual([]);
  });

  it("one taken after the change works for the new person", () => {
    switchToU2();
    toastForSession()({ title: "u2's result" });
    expect(titles()).toEqual(["u2's result"]);
  });
});

/** Each starts a request that `answer` settles, and fails unless told. */
interface Case {
  api: () => { mockReturnValueOnce: (p: never) => unknown };
  start: () => unknown;
  /** What u1 is told if they are still here. */
  says: string;
  prepare?: () => void;
}
const offer = {
  offer_id: "o1",
  dmp_id: "dmp-1",
  created_at: new Date(),
  items: [],
};
const failing: Record<string, Case> = {
  "adding a task": {
    api: () => vi.spyOn(tasksApi, "create"),
    start: () => useTaskStore.getState().addTask({ title: "T" } as never),
    says: "The task wasn't created",
  },
  "closing a task": {
    api: () => vi.spyOn(tasksApi, "complete"),
    start: () => useTaskStore.getState().completeTask("t1"),
    says: "The task wasn't closed",
  },
  "deleting a task": {
    api: () => vi.spyOn(tasksApi, "remove"),
    start: () => useTaskStore.getState().deleteTask("t1"),
    says: "The task wasn't deleted",
  },
  "reading reopen offers": {
    api: () => vi.spyOn(tasksApi, "reopenOffers"),
    start: () => useTaskStore.getState().loadReopenOffers("dmp-1"),
    says: "Couldn't load tasks to reopen",
  },
  "reopening from an offer": {
    api: () => vi.spyOn(tasksApi, "acceptOffer"),
    prepare: () => useTaskStore.setState({ reopenOffers: [offer] as never }),
    start: () => useTaskStore.getState().reopenFromOffer("o1", ["t1"]),
    says: "The tasks weren't reopened",
  },
  "dismissing an offer": {
    api: () => vi.spyOn(tasksApi, "dismissOffer"),
    start: () => useTaskStore.getState().dismissReopenOffer("o1"),
    says: "Couldn't dismiss it",
  },
  "unarchiving a plan": {
    api: () => vi.spyOn(dmpsApi, "unarchive"),
    start: () => useDmpStore.getState().unarchiveDmp("dmp-1"),
    says: "Couldn't restore the plan",
  },
  "approving a plan": {
    api: () => vi.spyOn(dmpsApi, "get"),
    start: () =>
      useDmpStore
        .getState()
        .approveDmp("dmp-1", { position: "Chair" } as never),
    says: "The plan wasn't approved",
  },
  "sending a plan back": {
    api: () => vi.spyOn(dmpsApi, "get"),
    start: () =>
      useDmpStore
        .getState()
        .returnDmp("dmp-1", { position: "Chair" } as never, "No"),
    says: "The plan wasn't sent back",
  },
  "starting a plan by hand": {
    api: () => vi.spyOn(dmpsApi, "create"),
    start: () => useDmpStore.getState().startManual("p1"),
    says: "Couldn't start a new plan",
  },
  "leaving a plan": {
    api: () => vi.spyOn(dmpsApi, "archive"),
    prepare: () => useDmpStore.setState({ openDmpId: "dmp-1", dmps: [] }),
    start: () => useDmpStore.getState().closeDraft("dmp-1"),
    says: "Couldn't leave the plan",
  },
  "recording a decision on a suggestion": {
    api: () => vi.spyOn(aiThreadApi, "decide"),
    prepare: () =>
      useAiThread.setState({
        threads: {
          "dmp-1": [
            {
              id: "e1",
              kind: "assistant",
              text: "",
              at: new Date(),
              proposals: [{ id: "x", status: "accepted" }],
            },
          ],
        } as never,
      }),
    start: () => useAiThread.getState().updateEntry("dmp-1", "e1", (e) => e),
    says: "Couldn't save your decision",
  },
  "moving a conversation to its plan": {
    api: () => vi.spyOn(aiThreadApi, "adopt"),
    start: () => useAiThread.getState().adopt("unscoped", "dmp-1"),
    says: "Couldn't move the conversation",
  },
  "clearing a conversation": {
    api: () => vi.spyOn(aiThreadApi, "clear"),
    start: () => useAiThread.getState().clear("dmp-1"),
    says: "Couldn't clear the conversation",
  },
};

describe("a store's failure", () => {
  const run = async (c: Case, change: () => void) => {
    const answer = deferred<never>();
    const api = c.api();
    api.mockReturnValueOnce(answer.promise as never);
    c.prepare?.();
    const running = c.start();
    await vi.waitFor(() => expect(api).toHaveBeenCalled());
    change();
    answer.reject(refused());
    await running;
    // Whatever the failure set off settles before looking.
    await new Promise<void>((done) => setTimeout(done));
  };
  for (const [name, c] of Object.entries(failing)) {
    it(`${name}: control, u1 still here is told`, async () => {
      await run(c, () => {});
      expect(titles()).toEqual([c.says]);
    });
    it(`${name}: u2, signed in meanwhile, isn't`, async () => {
      await run(c, switchToU2);
      expect(titles()).toEqual([]);
    });
  }
});

describe("a conversation read again once a request is answered", () => {
  const cases = {
    adopt: () => useAiThread.getState().adopt("unscoped", "dmp-1"),
    clear: () => useAiThread.getState().clear("dmp-1"),
  };
  for (const name of ["adopt", "clear"] as const)
    for (const changed of [false, true])
      it(`${name}: ${changed ? "not read, nor its failure told, for u2" : "control, read for u1, who is told it failed"}`, async () => {
        const answer = deferred<never>();
        const api = vi
          .spyOn(aiThreadApi, name)
          .mockReturnValueOnce(answer.promise);
        const list = vi.spyOn(aiThreadApi, "list").mockRejectedValue(refused());
        cases[name]();
        expect(api).toHaveBeenCalled();
        if (changed) switchToU2();
        answer.resolve(undefined as never);
        await new Promise<void>((done) => setTimeout(done));
        expect(list).toHaveBeenCalledTimes(changed ? 0 : 1);
        expect(titles()).toHaveLength(changed ? 0 : 1);
      });
});
