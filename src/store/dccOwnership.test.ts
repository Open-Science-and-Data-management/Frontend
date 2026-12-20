import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DccAnswer } from "@/config/dcc/types";
import type { DmpDraft } from "@/types/dmp";

vi.mock("@/api/dccApi", () => ({
  dccApi: {
    load: vi.fn(),
    save: vi.fn(),
    clear: vi.fn(),
    currentMode: vi.fn(),
    suggest: vi.fn(),
  },
}));

import { dccApi } from "@/api/dccApi";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";

/**
 * Phase 9 remediation, F9-2: a checklist save or clear started for u1 that
 * settles after u2 signed in changes nothing on u2's screen, even with u2
 * on the same plan, and shows u2 neither success nor an error.
 */

const save = vi.mocked(dccApi.save);
const clear = vi.mocked(dccApi.clear);

const answer = (item_id: string, by: string, option = "a"): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: [option],
  answered_by: by,
  answered_at: "2026-12-13T00:00:00.000Z",
});

const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const draft = {
  dataset: [{ dataset_id: "ds1", title: "d" }],
} as unknown as DmpDraft;

const signIn = (id: string | null) =>
  useAuthStore.setState({
    userId: id,
    user: id ? ({ user_id: id, role: "researcher" } as never) : null,
  });

/** Plan p1 open, with its checklist, for whoever is signed in now. */
const openP1 = (answers: Record<string, DccAnswer> = {}) => {
  useDmpStore.setState({ draft, openDmpId: "p1", status: "draft" });
  useDccStore.setState({
    dmpId: "p1",
    mode: "server",
    answers,
    suggestions: {},
    status: "ready",
  });
};

/** u1 → u2, and u2 opens the same plan. */
const u2OnTheSamePlan = (answers: Record<string, DccAnswer> = {}) => {
  signIn(null);
  signIn("u2");
  openP1(answers);
};

beforeEach(() => {
  vi.restoreAllMocks();
  save.mockReset();
  clear.mockReset();
  vi.mocked(dccApi.currentMode).mockReturnValue("server");
  signIn(null);
  signIn("u1");
  openP1();
});

describe("saving an answer (persist)", () => {
  it("control: for the same person, the answer shows", async () => {
    save.mockResolvedValueOnce(answer("data-1", "u1"));
    await useDccStore.getState().answerOther("data-1", "text");
    expect(useDccStore.getState().answers["data-1"]).toEqual(
      answer("data-1", "u1"),
    );
  });

  it("u1's save settling after u2 opened the same plan: nothing of u1's on u2's screen", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const saving = useDccStore.getState().answerOther("data-1", "u1 secret");
    u2OnTheSamePlan();
    sent.resolve({ ...answer("data-1", "u1"), other_text: "u1 secret" });
    await expect(saving).resolves.toBeUndefined();
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("u1's save failing after u2 signed in: no error reaches u2", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const saving = useDccStore.getState().skip("data-1");
    u2OnTheSamePlan();
    sent.reject(new Error("Someone else signed in"));
    await expect(saving).resolves.toBeUndefined();
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("control: a save failing for the same person still reports it", async () => {
    save.mockRejectedValueOnce(new Error("offline"));
    await expect(useDccStore.getState().skip("data-1")).rejects.toThrow(
      "offline",
    );
  });

  it("choose: u1's answer saved after u2 signed in is not reported as saved", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const choosing = useDccStore
      .getState()
      .choose("4.1", ["a"], { confirm: async () => true });
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    u2OnTheSamePlan();
    sent.resolve(answer("4.1", "u1"));
    expect(await choosing).toBe("cancelled");
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("choose: u1's save failing after u2 signed in isn't an error for u2", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const choosing = useDccStore
      .getState()
      .choose("4.1", ["a"], { confirm: async () => true });
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    u2OnTheSamePlan();
    sent.reject(new Error("Someone else signed in"));
    expect(await choosing).toBe("cancelled");
  });
});

describe("clearing an answer", () => {
  it("control: for the same person, the answer goes", async () => {
    openP1({ "data-1": answer("data-1", "u1") });
    clear.mockResolvedValueOnce(undefined);
    await useDccStore.getState().clear("data-1");
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("u1's clear settling after u2 opened the same plan: u2's own answer stays", async () => {
    openP1({ "data-1": answer("data-1", "u1") });
    const sent = deferred<void>();
    clear.mockReturnValueOnce(sent.promise);
    const clearing = useDccStore.getState().clear("data-1");
    u2OnTheSamePlan({ "data-1": answer("data-1", "u2", "b") });
    sent.resolve();
    await expect(clearing).resolves.toBeUndefined();
    expect(useDccStore.getState().answers).toEqual({
      "data-1": answer("data-1", "u2", "b"),
    });
  });

  it("u1's clear failing after u2 signed in: no error reaches u2", async () => {
    openP1({ "data-1": answer("data-1", "u1") });
    const sent = deferred<void>();
    clear.mockReturnValueOnce(sent.promise);
    const clearing = useDccStore.getState().clear("data-1");
    u2OnTheSamePlan({ "data-1": answer("data-1", "u2", "b") });
    sent.reject(new Error("Someone else signed in"));
    await expect(clearing).resolves.toBeUndefined();
    expect(Object.keys(useDccStore.getState().answers)).toEqual(["data-1"]);
  });
});

/**
 * F9-2, plan context: a save or clear started on plan p1 that settles after
 * the checklist went to p2 and back to p1 (same person) changes nothing on
 * the p1 that was opened again: that load's answers stand.
 */
describe("work settling after p1 → p2 → p1 (same person)", () => {
  const loadFor = (answers: DccAnswer[]) =>
    vi.mocked(dccApi.load).mockResolvedValueOnce({
      mode: "server",
      answers,
      suggestions: [],
    } as never);
  const p1ToP2AndBack = async (p1Answers: DccAnswer[] = []) => {
    loadFor([]);
    await useDccStore.getState().load("p2");
    loadFor(p1Answers);
    await useDccStore.getState().load("p1");
  };

  beforeEach(() => vi.mocked(dccApi.load).mockReset());

  it("control: p1 loaded again without leaving it, the save still shows", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const saving = useDccStore.getState().answerOther("data-1", "text");
    loadFor([]);
    await useDccStore.getState().load("p1");
    sent.resolve(answer("data-1", "u1"));
    await saving;
    expect(useDccStore.getState().answers["data-1"]).toEqual(
      answer("data-1", "u1"),
    );
  });

  it("a save settling after p1 → p2 → p1: the reopened p1 keeps what its load gave", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const saving = useDccStore.getState().answerOther("data-1", "old");
    await p1ToP2AndBack([answer("data-2", "u1")]);
    sent.resolve(answer("data-1", "u1"));
    await expect(saving).resolves.toBeUndefined();
    expect(Object.keys(useDccStore.getState().answers)).toEqual(["data-2"]);
  });

  it("choose: saved for p1 is still reported saved after p1 → p2 → p1 (audit F-5), but not written over the reopened p1", async () => {
    const sent = deferred<DccAnswer>();
    save.mockReturnValueOnce(sent.promise);
    const choosing = useDccStore
      .getState()
      .choose("4.1", ["a"], { confirm: async () => true });
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    await p1ToP2AndBack();
    sent.resolve(answer("4.1", "u1"));
    expect(await choosing).toBe("saved");
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("a clear settling after p1 → p2 → p1: the reopened p1's answer stays", async () => {
    openP1({ "data-1": answer("data-1", "u1") });
    const sent = deferred<void>();
    clear.mockReturnValueOnce(sent.promise);
    const clearing = useDccStore.getState().clear("data-1");
    await p1ToP2AndBack([answer("data-1", "u1", "b")]);
    sent.resolve();
    await expect(clearing).resolves.toBeUndefined();
    expect(useDccStore.getState().answers).toEqual({
      "data-1": answer("data-1", "u1", "b"),
    });
  });

  it("control: a clear on p1 loaded again without leaving it still takes effect", async () => {
    openP1({ "data-1": answer("data-1", "u1") });
    const sent = deferred<void>();
    clear.mockReturnValueOnce(sent.promise);
    const clearing = useDccStore.getState().clear("data-1");
    loadFor([answer("data-1", "u1")]);
    await useDccStore.getState().load("p1");
    sent.resolve();
    await clearing;
    expect(useDccStore.getState().answers).toEqual({});
  });
});
