import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/dccApi", () => ({
  dccApi: {
    load: vi.fn(),
    save: vi.fn(async (_id: string, answer: unknown) => answer),
    clear: vi.fn(),
    currentMode: vi.fn(() => "local"),
    suggest: vi.fn(),
  },
}));

import * as aiStream from "@/api/aiStream";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { setSessionUserId } from "@/config/current-user";
import type { WritePlan } from "@/config/dcc/writes";
import { useAiThread, type ThreadTurn } from "@/store/aiThread";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import type { ChatProposal } from "@/store/chatTools";
import { useDccStore } from "@/store/dccStore";
import { isRegenerating, useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";

/**
 * F5 Layer 2, step 0: what an action started for one plan may do once the
 * person has moved to another (or away and back). Each test starts work on
 * plan A, switches plans while it waits, and checks that plan B (and A's
 * own state) come out as they should.
 *
 * Written against the store's current API, before the refactor; the ones
 * that fail show the races the audit found. Only `openId` names the open
 * plan, so the identity split (openDmpId) changes one line here.
 */

const openId = () => useDmpStore.getState().openDmpId;
const busy = (dmpId: string, flag: string) =>
  isRegenerating(useDmpStore.getState().regenerating, dmpId, flag);
const store = () => useDmpStore.getState();

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const serverPlan = (overrides: Partial<ServerDmp> = {}): ServerDmp => ({
  object: "dmp",
  dmp_id: "dmp-1",
  project_id: "p1",
  title: "Plan A",
  description: "",
  language: "eng",
  status: "draft",
  plan_mode: "institutional",
  active_version: null,
  created_at: "2025-01-01T00:00:00.000Z",
  updated_at: "2025-01-03T00:00:00.000Z",
  archived_at: null,
  researcher: { user_id: "u1", name: "Aran" },
  draft: { title: "Plan A" },
  draft_revision: 3,
  versions: [],
  ...overrides,
});

const planA = (draft: Record<string, unknown> = {}) =>
  serverPlan({ draft: { title: "Plan A", description: "About A", ...draft }, draft_revision: 3 });
const planB = (draft: Record<string, unknown> = {}, draft_revision = 9) =>
  serverPlan({ dmp_id: "dmp-2", title: "Plan B", draft: { title: "Plan B", ...draft }, draft_revision });

/** The server's copies, by plan; tests replace them as the plans move on. */
let server: Record<string, ServerDmp>;

const open = async (id: string) => {
  store().openDmp(id);
  await vi.waitFor(() => expect(store().opening).toBe(false));
};

beforeEach(() => {
  localStorage.clear();
  useDmpStore.setState({ openDmpId: null, dmps: [], conflict: null, restoredFrom: null, coverage: null, regenerating: {} });
  server = { "dmp-1": planA(), "dmp-2": planB() };
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id) => server[id]);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
});

afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null });
  vi.restoreAllMocks();
});

describe("plan actions keep to the plan they started for (F5 layer 2)", () => {
  it("act(): submitting A uses A's revision, even after switching to B during the save", async () => {
    await open("dmp-1");
    const save = deferred<{ draft_revision: number; draft: Record<string, unknown> }>();
    vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
    const submit = vi.spyOn(dmpsApi, "submit").mockResolvedValue(server["dmp-1"]);
    store().setField("dmp-1", "description", "Edited in A");

    const submitting = store().submitForApproval("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.saveDraft).toHaveBeenCalled());
    await open("dmp-2"); // revision 9
    save.resolve({ draft_revision: 4, draft: {} });
    await submitting;

    expect(submit).toHaveBeenCalledWith("dmp-1", 4);
  });

  it("closeDraft(): archiving A doesn't clear B's editor or its conflict", async () => {
    // B has a clash waiting on the person.
    await open("dmp-2");
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "draft_conflict",
        message: "changed",
        details: { draft: { title: "Theirs" }, draft_revision: 10 },
      }),
    );
    store().setField("dmp-2", "title", "Mine");
    await store().flushDraft("dmp-2");
    expect(store().conflict?.dmpId).toBe("dmp-2");
    server["dmp-2"] = planB({ title: "Theirs" }, 10);

    await open("dmp-1");
    const archive = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "archive").mockReturnValueOnce(archive.promise);
    const closing = store().closeDraft("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.archive).toHaveBeenCalledWith("dmp-1"));
    await open("dmp-2");
    archive.resolve(serverPlan({ archived_at: "2026-12-19T00:00:00.000Z" }));
    expect(await closing).toBe("archived");

    expect(openId()).toBe("dmp-2");
    expect(store().draft.title).toBe("Mine");
    expect(store().conflict?.dmpId).toBe("dmp-2");
  });

  it("restoreVersion(): restoring A doesn't mark B as restored", async () => {
    await open("dmp-1");
    const restore = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "restore").mockReturnValueOnce(restore.promise);

    const restoring = store().restoreVersion("dmp-1", 1);
    await vi.waitFor(() => expect(dmpsApi.restore).toHaveBeenCalledWith("dmp-1", 1, 3));
    await open("dmp-2");
    restore.resolve(server["dmp-1"]);
    await restoring;

    expect(openId()).toBe("dmp-2");
    expect(store().restoredFrom).toBeNull();
  });

  it("analyzeProposal(): A's redraft doesn't set B's coverage", async () => {
    await open("dmp-1");
    const run = deferred<Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValueOnce(run.promise);

    const redraft = store().analyzeProposal({ projectId: "p1", fileId: "f1", replace: "dmp-1" });
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    await open("dmp-2");
    run.resolve({ text: "", proposals: [], dmpId: "dmp-1", usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 } });
    const result = await redraft;

    expect(result.opened).toBe(false);
    expect(openId()).toBe("dmp-2");
    expect(store().coverage).toBeNull();
  });

  it("regenerateField(): A's busy field doesn't show as busy in B", async () => {
    await open("dmp-1");
    const run = deferred<Awaited<ReturnType<typeof aiStream.runAiAction>>>();
    vi.spyOn(aiStream, "runAiAction").mockReturnValueOnce(run.promise);
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);

    const regenerating = store().regenerateField("dmp-1", "description", "Description", { kind: "formal" });
    await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalled());
    expect(busy("dmp-1", "description")).toBe(true); // in A, it is
    await open("dmp-2");
    expect(busy("dmp-2", "description")).toBe(false);
    expect(busy("dmp-1", "description")).toBe(true); // still A's

    run.resolve({} as Awaited<ReturnType<typeof aiStream.runAiAction>>);
    await regenerating;
  });
});

describe("other stores keep to the plan too (F5 layer 2)", () => {
  const proposal = (): ChatProposal => ({
    id: "prop-1",
    kind: "field",
    label: "Description",
    before: "About A",
    after: "From the chat",
    value: "From the chat",
    beforeValue: "About A",
    path: "description",
    needsHumanConfirm: false,
    status: "pending",
  });
  const turn = (): ThreadTurn => ({
    id: "msg-1",
    kind: "assistant",
    text: "Here's a change",
    at: new Date(),
    proposals: [proposal()],
  });
  const statusInA = () =>
    (useAiThread.getState().threads["dmp-1"]?.[0] as ThreadTurn | undefined)?.proposals?.[0].status;

  beforeEach(() => {
    useAiThread.setState({ threads: { "dmp-1": [turn()] } });
  });

  it("chat: the proposal applies in its own plan (control)", async () => {
    await open("dmp-1");
    useChatStore.getState().acceptProposal("dmp-1", "msg-1", "prop-1");
    expect(store().draft.description).toBe("From the chat");
    expect(statusInA()).toBe("accepted");
  });

  it("chat: a proposal from A's thread can't be applied to B", async () => {
    await open("dmp-1");
    await open("dmp-2");
    // From A's thread (its screen, still mounted, or a stale callback)…
    useChatStore.getState().acceptProposal("dmp-1", "msg-1", "prop-1");
    useChatStore.getState().acceptAll("dmp-1", "msg-1");
    // …or with B named: the message isn't in B's thread.
    useChatStore.getState().acceptProposal("dmp-2", "msg-1", "prop-1");
    useChatStore.getState().acceptAll("dmp-2", "msg-1");

    expect(store().draft.description).toBeUndefined();
    expect(statusInA()).toBe("pending");
    await open("dmp-1");
    expect(store().draft.description).toBe("About A");
  });

  describe("DCC: a confirmation dialog opened for A", () => {
    beforeEach(async () => {
      useAuthStore.setState({ userId: "user-1" });
      server["dmp-1"] = planA({ ethical_issues_exist: false });
      server["dmp-2"] = planB({ ethical_issues_exist: false });
      useDccStore.setState({ dmpId: "dmp-1", mode: "local", answers: {}, suggestions: {}, status: "ready" });
      await open("dmp-1");
    });

    /** Starts answering 4.1 (overwrites "no ethical issues": asks first). */
    const answerWithDialog = () => {
      const dialog = deferred<boolean>();
      const confirm = vi.fn((_plan: WritePlan) => dialog.promise);
      const choosing = useDccStore.getState().choose("4.1", ["a"], { confirm });
      return { dialog, confirm, choosing };
    };

    it("writes nothing to B when confirmed after switching to B", async () => {
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      await open("dmp-2");
      dialog.resolve(true);

      expect(await choosing).toBe("cancelled");
      expect(store().draft.ethical_issues_exist).toBe(false);
      await open("dmp-1");
      expect(store().draft.ethical_issues_exist).toBe(false);
    });

    it("writes nothing when A was left and opened again before confirming (A → B → A)", async () => {
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      await open("dmp-2");
      await open("dmp-1");
      dialog.resolve(true);

      // What was confirmed was planned against the A that was left; the
      // person answers again against the A that's open now.
      expect(await choosing).toBe("cancelled");
      expect(store().draft.ethical_issues_exist).toBe(false);
    });
  });
});

describe("plan changes name their plan (F5 layer 2, step 2)", () => {
  /** A open, then B: B is in the editor, A parked with its own state. */
  const aThenB = async () => {
    await open("dmp-1");
    await open("dmp-2");
  };

  it("releasing A after B opened leaves B open", async () => {
    await aThenB();
    expect(store().releasePlan("dmp-1")).toBe(false);
    expect(openId()).toBe("dmp-2");
    expect(store().draft.title).toBe("Plan B");
  });

  it("every editor action for A is ignored while B is open, and A is untouched", async () => {
    await aThenB();
    const save = vi.spyOn(dmpsApi, "saveDraft");
    const before = store().draft;
    const a = "dmp-1";
    vi.useFakeTimers();
    store().setField(a, "title", "Written to the wrong plan");
    store().addContributor(a);
    store().addContributorFromProfile(a);
    store().updateContributor(a, "c1", { name: "X" });
    store().removeContributor(a, "c1");
    store().setPrimaryContact(a, "c1");
    store().addCost(a);
    store().updateCost(a, "k1", { title: "X" });
    store().removeCost(a, "k1");
    store().addDataset(a, "raw");
    store().updateDataset(a, "d1", { title: "X" });
    store().removeDataset(a, "d1");
    store().changeDatasetType(a, "d1", "software");
    store().changeDatasetDomain(a, "d1", "generic");

    expect(store().draft).toBe(before);
    expect(store().saveState).toBe("saved");
    // No autosave was scheduled for either plan: run every pending timer.
    try {
      vi.runAllTimers();
    } finally {
      vi.useRealTimers();
    }
    expect(save).not.toHaveBeenCalled();
    await open("dmp-1");
    expect(store().draft).toEqual({ title: "Plan A", description: "About A" });
  });

  it("an editor action without a plan does nothing", async () => {
    await open("dmp-1");
    store().setField(null, "title", "Nowhere");
    expect(store().addContributorFromProfile(null)).toBe(false);
    expect(store().draft.title).toBe("Plan A");
    expect(store().saveState).toBe("saved");
  });

  it("the open plan's own actions still work", async () => {
    await open("dmp-2");
    store().setField("dmp-2", "title", "Renamed B");
    expect(store().draft.title).toBe("Renamed B");
    expect(store().saveState).toBe("unsaved");
  });

  it("workflow actions for A are refused while B is open, and send nothing", async () => {
    await aThenB();
    const calls = [
      vi.spyOn(dmpsApi, "submit"),
      vi.spyOn(dmpsApi, "finalize"),
      vi.spyOn(dmpsApi, "saveMinorEdits"),
      vi.spyOn(dmpsApi, "submitRevision"),
      vi.spyOn(dmpsApi, "restore"),
      vi.spyOn(dmpsApi, "saveDraft"),
      vi.spyOn(dmpsApi, "archive"),
      vi.spyOn(dmpsApi, "discard"),
      vi.spyOn(aiStream, "runAiAction"),
    ];
    const a = "dmp-1";
    expect(await store().submitForApproval(a)).toBe(false);
    expect(await store().finalize(a)).toBe(false);
    expect(await store().saveMinorEdits(a)).toBe(false);
    expect(await store().submitRevision(a)).toBe(false);
    expect(await store().restoreVersion(a, 1)).toBe(false);
    expect(await store().flushDraft(a)).toBe(false);
    expect(await store().closeDraft(a)).toBe("kept");
    await store().regenerateField(a, "description", "Description", { kind: "formal" });
    for (const call of calls) expect(call).not.toHaveBeenCalled();
    expect(openId()).toBe("dmp-2");
    expect(store().regenerating).toEqual({});
  });

  it("marking tasks generated names the plan, open or not", async () => {
    await aThenB();
    store().markTasksGenerated("dmp-1");
    expect(store().dmps.find((d) => d.dmp_id === "dmp-1")?.tasks_generated).toBe(true);
    // B's own flag isn't touched.
    expect(store().tasksGenerated).toBe(false);
  });
});

describe("async work after the person moves on (F5 layer 2, step 3)", () => {
  type Saved = { draft_revision: number; draft: Record<string, unknown> };
  type Stream = Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>;
  type AiRun = Awaited<ReturnType<typeof aiStream.runAiAction>>;
  const streamResult = (dmpId: string): Stream => ({
    text: "",
    proposals: [],
    dmpId,
    usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
  });

  it("act(): A → B → A during the save still finalizes A at A's revision", async () => {
    await open("dmp-1");
    const save = deferred<Saved>();
    vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
    const finalize = vi.spyOn(dmpsApi, "finalize").mockResolvedValue(server["dmp-1"]);
    store().setField("dmp-1", "description", "Edited in A");

    const finalizing = store().finalize("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.saveDraft).toHaveBeenCalled());
    await open("dmp-2");
    await open("dmp-1");
    save.resolve({ draft_revision: 4, draft: {} });
    expect(await finalizing).toBe(true);
    expect(finalize).toHaveBeenCalledWith("dmp-1", 4);
  });

  it("act(): A's save failing after a switch sends nothing", async () => {
    await open("dmp-1");
    const save = deferred<Saved>();
    vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
    const submit = vi.spyOn(dmpsApi, "submit");
    store().setField("dmp-1", "description", "Edited in A");

    const submitting = store().submitForApproval("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.saveDraft).toHaveBeenCalled());
    await open("dmp-2");
    save.reject(new Error("offline"));
    expect(await submitting).toBe(false);
    expect(submit).not.toHaveBeenCalled();
    expect(openId()).toBe("dmp-2");
  });

  it("closeDraft(): A → B → A during the archive closes A as before", async () => {
    await open("dmp-1");
    const archive = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "archive").mockReturnValueOnce(archive.promise);
    const closing = store().closeDraft("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.archive).toHaveBeenCalledWith("dmp-1"));
    await open("dmp-2");
    await open("dmp-1");
    archive.resolve(serverPlan({ archived_at: "2026-12-19T00:00:00.000Z" }));
    expect(await closing).toBe("archived");
    expect(openId()).toBeNull();
    expect(store().lastActiveDmpId).toBeNull();
    expect(store().draft).toEqual({});
  });

  it("closeDraft(): a plan closed after B opened isn't the one to continue, B is", async () => {
    await open("dmp-1");
    const archive = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "archive").mockReturnValueOnce(archive.promise);
    const closing = store().closeDraft("dmp-1");
    await vi.waitFor(() => expect(dmpsApi.archive).toHaveBeenCalled());
    await open("dmp-2");
    archive.resolve(serverPlan({ archived_at: "2026-12-19T00:00:00.000Z" }));
    await closing;
    expect(store().lastActiveDmpId).toBe("dmp-2");
    expect(store().draft.title).toBe("Plan B");
    // A's session is over: reopening it starts afresh from the server.
    expect(store().dmps.find((d) => d.dmp_id === "dmp-1")?.archived_at).toBeInstanceOf(Date);
  });

  it("restoreVersion(): A → B → A shows A's restore on A", async () => {
    await open("dmp-1");
    const restore = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "restore").mockReturnValueOnce(restore.promise);
    const restoring = store().restoreVersion("dmp-1", 1);
    await vi.waitFor(() => expect(dmpsApi.restore).toHaveBeenCalledWith("dmp-1", 1, 3));
    await open("dmp-2");
    await open("dmp-1");
    restore.resolve(server["dmp-1"]);
    expect(await restoring).toBe(true);
    expect(openId()).toBe("dmp-1");
    expect(store().restoredFrom).toBe(1);
  });

  it("analyzeProposal(): A's redraft finishing after A → B → A doesn't reopen anything, and its coverage shows on A", async () => {
    await open("dmp-1");
    const run = deferred<Stream>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValueOnce(run.promise);
    const openSpy = vi.spyOn(store(), "openDmp");

    const redraft = store().analyzeProposal({ projectId: "p1", fileId: "f1", replace: "dmp-1" });
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    await open("dmp-2");
    await open("dmp-1");
    openSpy.mockClear();
    run.resolve(streamResult("dmp-1"));
    const result = await redraft;

    expect(result.opened).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
    expect(openId()).toBe("dmp-1");
    expect(store().coverage).toBe("ok");
  });

  it("analyzeProposal(): a new plan made while the person went A → B → A isn't opened over A", async () => {
    await open("dmp-1");
    server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", draft: { title: "New from AI" } });
    const run = deferred<Stream>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValueOnce(run.promise);

    const analyzing = store().analyzeProposal({ projectId: "p1", fileId: "f1" });
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    await open("dmp-2");
    await open("dmp-1");
    run.resolve(streamResult("dmp-3"));
    const result = await analyzing;

    expect(result).toMatchObject({ dmpId: "dmp-3", opened: false });
    expect(openId()).toBe("dmp-1");
    expect(store().draft.title).toBe("Plan A");
    expect(store().coverage).toBeNull();
  });

  it("analyzeProposal(): with no switch, the new plan opens and shows its coverage (control)", async () => {
    await open("dmp-1");
    server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", draft: { title: "New from AI" } });
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValueOnce(streamResult("dmp-3"));
    const result = await store().analyzeProposal({ projectId: "p1", fileId: "f1" });
    expect(result.opened).toBe(true);
    expect(openId()).toBe("dmp-3");
    expect(store().coverage).toBe("ok");
  });

  it("regenerateField(): the same field in A and B each keep their own spinner", async () => {
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
    const runs = { a: deferred<AiRun>(), b: deferred<AiRun>() };
    vi.spyOn(aiStream, "runAiAction")
      .mockReturnValueOnce(runs.a.promise)
      .mockReturnValueOnce(runs.b.promise);
    server["dmp-2"] = planB({ description: "About B" });

    await open("dmp-1");
    const inA = store().regenerateField("dmp-1", "description", "Description", { kind: "formal" });
    await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalledTimes(1));
    await open("dmp-2");
    expect(busy("dmp-2", "description")).toBe(false);
    const inB = store().regenerateField("dmp-2", "description", "Description", { kind: "formal" });
    await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalledTimes(2));
    expect(aiStream.runAiAction).toHaveBeenNthCalledWith(1, "dmp-1", "regenerate-field", expect.anything());
    expect(aiStream.runAiAction).toHaveBeenNthCalledWith(2, "dmp-2", "regenerate-field", expect.anything());
    expect(busy("dmp-1", "description")).toBe(true);
    expect(busy("dmp-2", "description")).toBe(true);

    // A finishes first: its cleanup leaves B's spinner alone.
    runs.a.resolve({} as AiRun);
    await inA;
    expect(busy("dmp-1", "description")).toBe(false);
    expect(busy("dmp-2", "description")).toBe(true);

    runs.b.resolve({} as AiRun);
    await inB;
    expect(store().regenerating).toEqual({});
  });

  it("regenerateField(): going back to A during its run shows A's spinner again", async () => {
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
    const run = deferred<AiRun>();
    vi.spyOn(aiStream, "runAiAction").mockReturnValueOnce(run.promise);
    await open("dmp-1");
    const regenerating = store().regenerateField("dmp-1", "title", "Title", { kind: "formal" });
    await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalled());
    await open("dmp-2");
    await open("dmp-1");
    expect(busy("dmp-1", "title")).toBe(true);
    run.reject(new Error("failed"));
    await regenerating;
    expect(busy("dmp-1", "title")).toBe(false);
  });
});

describe("cross-store identity (F5 layer 2, step 4)", () => {
  describe("DCC: what a confirmation dialog was computed from", () => {
    beforeEach(async () => {
      useAuthStore.setState({ userId: "user-1" });
      server["dmp-1"] = planA({ ethical_issues_exist: false });
      server["dmp-2"] = planB({ ethical_issues_exist: false });
      useDccStore.setState({ dmpId: "dmp-1", mode: "local", answers: {}, suggestions: {}, status: "ready" });
      await open("dmp-1");
    });

    const answerWithDialog = () => {
      const dialog = deferred<boolean>();
      const confirm = vi.fn((_plan: WritePlan) => dialog.promise);
      const choosing = useDccStore.getState().choose("4.1", ["a"], { confirm });
      return { dialog, confirm, choosing };
    };

    it("applies when nothing changed while the dialog was open (control)", async () => {
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      dialog.resolve(true);
      expect(await choosing).toBe("saved");
      expect(store().draft.ethical_issues_exist).toBe(true);
    });

    it("cancels after A → B → A even when A comes back with the very same draft", async () => {
      // Unsaved typing in A, whose save is still out: A's editor state comes
      // back exactly as it was left (same draft object), so only "which
      // open of A" tells the dialog's copy from the one open now.
      const save = deferred<{ draft_revision: number; draft: Record<string, unknown> }>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValue(save.promise);
      store().setField("dmp-1", "title", "Typed in A");
      const left = store().draft;
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      store().openDmp("dmp-2");
      store().openDmp("dmp-1");
      expect(store().draft).toBe(left);
      dialog.resolve(true);

      expect(await choosing).toBe("cancelled");
      expect(store().draft.ethical_issues_exist).toBe(false);
      save.resolve({ draft_revision: 4, draft: {} });
    });

    it("cancels when a newer server copy came in while the dialog was open", async () => {
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      // Another tab saved meanwhile; this tab picks it up (revision 5).
      server["dmp-1"] = serverPlan({
        draft: { title: "Plan A", description: "Changed elsewhere", ethical_issues_exist: false },
        draft_revision: 5,
      });
      await store().refreshDmp("dmp-1");
      expect(store().draftRevision).toBe(5);
      dialog.resolve(true);

      expect(await choosing).toBe("cancelled");
      expect(store().draft.ethical_issues_exist).toBe(false);
      expect(store().draft.description).toBe("Changed elsewhere");
    });

    it("cancels when the draft was edited while the dialog was open", async () => {
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      store().setField("dmp-1", "ethical_issues_exist", true);
      store().setField("dmp-1", "ethical_issues_exist", false);
      dialog.resolve(true);
      expect(await choosing).toBe("cancelled");
      expect(store().draft.ethical_issues_exist).toBe(false);
    });

    it("still applies after this tab's own save of the same draft bumped the revision", async () => {
      store().setField("dmp-1", "title", "Typed before answering");
      const save = deferred<{ draft_revision: number; draft: Record<string, unknown> }>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      const { dialog, confirm, choosing } = answerWithDialog();
      await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
      const flushed = store().flushDraft("dmp-1");
      save.resolve({ draft_revision: 4, draft: {} });
      expect(await flushed).toBe(true);
      expect(store().draftRevision).toBe(4);
      dialog.resolve(true);

      expect(await choosing).toBe("saved");
      expect(store().draft.ethical_issues_exist).toBe(true);
      expect(store().draft.title).toBe("Typed before answering");
    });
  });

  describe("chat: the thread on screen names the plan", () => {
    beforeEach(() => {
      useChatStore.setState({ isThinking: false, pendingTicket: null });
    });

    it("sending asks about the thread's plan, not the one open in the editor", async () => {
      await open("dmp-1");
      await open("dmp-2");
      const run = vi.spyOn(aiStream, "runAiAction").mockResolvedValue({} as never);
      vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
      await useChatStore.getState().send("dmp-1", "About plan A?");
      expect(run).toHaveBeenCalledWith("dmp-1", "chat", expect.objectContaining({ message: "About plan A?" }), expect.anything());
    });

    it("does nothing without a thread to belong to", async () => {
      await open("dmp-1");
      const run = vi.spyOn(aiStream, "runAiAction");
      await useChatStore.getState().send(null, "Lost question");
      expect(await useChatStore.getState().suggestChanges({ dmpId: null, source: "current", direction: "", targetIds: ["dmp:description"] })).toBeNull();
      useAiThread.setState({ threads: { "dmp-1": [] } });
      useChatStore.getState().clear(null);
      expect(run).not.toHaveBeenCalled();
      expect(useChatStore.getState().isThinking).toBe(false);
    });

    it("suggestions for A aren't drafted from B's fields", async () => {
      // B has a description of its own, which a slip would send as A's.
      server["dmp-2"] = planB({ description: "About B" });
      await open("dmp-1");
      await open("dmp-2");
      const run = vi.spyOn(aiStream, "runAiAction");
      const result = await useChatStore.getState().suggestChanges({
        dmpId: "dmp-1",
        source: "current",
        direction: "",
        targetIds: ["dmp:description"],
      });
      expect(result).toBeNull();
      expect(run).not.toHaveBeenCalled();
    });

    it("suggestions for the plan on screen and in the editor go ahead (control)", async () => {
      await open("dmp-1");
      const run = vi.spyOn(aiStream, "runAiAction").mockResolvedValue({ entryId: "e1" } as never);
      vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
      await useChatStore.getState().suggestChanges({
        dmpId: "dmp-1",
        source: "current",
        direction: "",
        targetIds: ["dmp:description"],
      });
      expect(run).toHaveBeenCalledWith("dmp-1", "suggest", expect.anything(), expect.anything());
    });
  });
});

// ---------------------------------------------------------------------------
// Step 5: F8 conflict resolution under the identity split.
// ---------------------------------------------------------------------------

describe("F8 conflicts keep to their plan (F5 layer 2, step 5)", () => {
  type Saved = { draft_revision: number; draft: Record<string, unknown> };
  const clash = (draft: Record<string, unknown>, revision: number) =>
    new ApiError({ status: 409, code: "draft_conflict", message: "changed", details: { draft, draft_revision: revision } });

  /** Edits `field` in the open plan; its save meets another session's. */
  const conflictIn = async (dmpId: string, edits: Record<string, string>, theirs: Record<string, unknown>, revision: number) => {
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(clash(theirs, revision));
    for (const [field, value] of Object.entries(edits)) store().setField(dmpId, field as never, value as never);
    expect(await store().flushDraft(dmpId)).toBe(false);
    expect(store().conflict?.dmpId).toBe(dmpId);
  };
  const item = (key: string) => store().conflict?.items.find((i) => i.key === key);

  /** A: description clashes at revision 10, picked "mine". */
  const conflictInA = async () => {
    await open("dmp-1");
    await conflictIn("dmp-1", { description: "Mine A" }, { title: "Plan A", description: "Theirs A" }, 10);
    store().chooseConflict("dmp-1", "description", "mine");
  };
  /** B: title clashes at revision 20, picked "theirs". */
  const conflictInB = async () => {
    await open("dmp-2");
    await conflictIn("dmp-2", { title: "Mine B" }, { title: "Theirs B" }, 20);
    store().chooseConflict("dmp-2", "title", "theirs");
  };

  describe("ownership", () => {
    it("A's clash isn't B's: not shown on B, and A's actions while B is open change nothing", async () => {
      await conflictInA();
      server["dmp-1"] = planA({ description: "Theirs A" });
      server["dmp-1"].draft_revision = 10;
      await open("dmp-2");
      expect(store().conflict).toBeNull();
      const bDraft = store().draft;

      store().chooseConflict("dmp-1", "description", "theirs");
      store().chooseAllConflicts("dmp-1", "theirs");
      const save = vi.spyOn(dmpsApi, "saveDraft");
      expect(await store().applyConflicts("dmp-1", 10)).toBe("none");
      expect(save).not.toHaveBeenCalled();
      expect(store().draft).toBe(bDraft);
      expect(store().conflict).toBeNull();

      // A → B → A: A's clash, as it was left, pick included.
      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 10 });
      expect(item("description")).toMatchObject({ base: "About A", mine: "Mine A", theirs: "Theirs A", choice: "mine" });
      expect(store().draft.description).toBe("Mine A");
    });
  });

  describe("parked sessions", () => {
    it("A and B each keep their own draft, revision, clash and picks across A → B → A → B", async () => {
      await conflictInA();
      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A" }, draft_revision: 10 });
      await conflictInB();
      server["dmp-2"] = planB({ title: "Theirs B" }, 20);
      const save = vi.spyOn(dmpsApi, "saveDraft");

      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 10 });
      expect(store().conflict?.items.map((i) => [i.key, i.choice])).toEqual([["description", "mine"]]);
      expect(store().draftRevision).toBe(10);
      expect(store().draft).toMatchObject({ title: "Plan A", description: "Mine A" });
      expect(store().saveState).toBe("unsaved");

      await open("dmp-2");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-2", revision: 20 });
      expect(store().conflict?.items.map((i) => [i.key, i.choice])).toEqual([["title", "theirs"]]);
      expect(store().draftRevision).toBe(20);
      expect(store().draft.title).toBe("Mine B");
      expect(store().draft.description).toBeUndefined();

      // Neither clash was saved over while the other plan was open.
      expect(save).not.toHaveBeenCalled();
    });

    it("a clash found while A is parked lands in A's session, shows only when A is open again", async () => {
      await open("dmp-1");
      store().setField("dmp-1", "description", "Mine A");
      // Leaving A saves it; that save meets another session's.
      const save = deferred<Saved>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      await open("dmp-2");
      save.reject(clash({ title: "Plan A", description: "Theirs A" }, 10));
      await vi.waitFor(() => expect(store().dmps.length).toBeGreaterThan(0));
      await Promise.resolve();
      expect(store().conflict).toBeNull();
      expect(store().draft.title).toBe("Plan B");

      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A" }, draft_revision: 10 });
      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 10 });
      expect(item("description")).toMatchObject({ mine: "Mine A", theirs: "Theirs A", choice: undefined });
    });

    it("a closed session's clash is gone: an apply from the old screen writes nothing", async () => {
      const { setSessionUserId } = await import("@/config/current-user");
      setSessionUserId("u1");
      await conflictInA();
      const old = store().conflict!;
      // The session ends (sign-out), and A is opened again with no one's
      // kept edits to bring back.
      setSessionUserId(null);
      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A" }, draft_revision: 10 });
      await open("dmp-1");
      const save = vi.spyOn(dmpsApi, "saveDraft");
      expect(await store().applyConflicts(old.dmpId, old.revision)).toBe("none");
      expect(save).not.toHaveBeenCalled();
      expect(store().draft.description).toBe("Theirs A");
    });
  });

  describe("applying", () => {
    it("applying A's picks while B is open does nothing to either; B's apply uses B's picks only", async () => {
      await conflictInA();
      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A" }, draft_revision: 10 });
      await conflictInB();
      server["dmp-2"] = planB({ title: "Theirs B" }, 20);

      expect(await store().applyConflicts("dmp-1", 10)).toBe("none");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-2", revision: 20 });

      const save = vi.spyOn(dmpsApi, "saveDraft").mockResolvedValueOnce({ draft_revision: 21, draft: {} });
      expect(await store().applyConflicts("dmp-2", 20)).toBe("applied");
      expect(save).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledWith("dmp-2", expect.objectContaining({ title: "Theirs B" }), 20);
      expect(save.mock.calls[0][1]).not.toHaveProperty("description");

      // A's clash and pick are still there for A.
      await open("dmp-1");
      expect(item("description")?.choice).toBe("mine");
    });

    it("A's apply finishing after the person opened B: saved as A's, B untouched", async () => {
      await conflictInA();
      const save = deferred<Saved>();
      const saveDraft = vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      const applying = store().applyConflicts("dmp-1", 10);
      await vi.waitFor(() => expect(saveDraft).toHaveBeenCalled());
      await open("dmp-2");
      const bDraft = store().draft;
      save.resolve({ draft_revision: 11, draft: {} });

      expect(await applying).toBe("applied");
      expect(saveDraft).toHaveBeenCalledWith("dmp-1", expect.objectContaining({ description: "Mine A" }), 10);
      expect(store().draft).toBe(bDraft);
      expect(store().draftRevision).toBe(9);
      expect(store().conflict).toBeNull();

      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Mine A" }, draft_revision: 11 });
      await open("dmp-1");
      expect(store().conflict).toBeNull();
      expect(store().draftRevision).toBe(11);
      expect(store().saveState).toBe("saved");
    });

    it("rejects picks made against an older copy after A → B → A brought a newer one", async () => {
      await conflictInA();
      const old = store().conflict!;
      await open("dmp-2");
      // Meanwhile the other session changed A's description again.
      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A again" }, draft_revision: 11 });
      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 11 });
      const save = vi.spyOn(dmpsApi, "saveDraft");

      expect(await store().applyConflicts("dmp-1", old.revision)).toBe("stale");
      expect(save).not.toHaveBeenCalled();
      expect(store().draft.description).toBe("Mine A");
      // The newer server value cleared the pick made against the older.
      expect(item("description")).toMatchObject({ base: "About A", theirs: "Theirs A again", choice: undefined });
    });

    it("a second server save during the apply clashes again, in A's session, while B is open", async () => {
      await conflictInA();
      const save = deferred<Saved>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      const applying = store().applyConflicts("dmp-1", 10);
      await vi.waitFor(() => expect(dmpsApi.saveDraft).toHaveBeenCalled());
      await open("dmp-2");
      save.reject(clash({ title: "Plan A", description: "Theirs A twice" }, 11));

      expect(await applying).toBe("conflict");
      expect(store().conflict).toBeNull();
      expect(store().draft.title).toBe("Plan B");

      server["dmp-1"] = serverPlan({ draft: { title: "Plan A", description: "Theirs A twice" }, draft_revision: 11 });
      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 11 });
      // Against the copy the first clash settled on: the resolution is "mine".
      expect(item("description")).toMatchObject({ base: "Theirs A", mine: "Mine A", theirs: "Theirs A twice", choice: undefined });
    });
  });

  describe("a newer server copy while the panel is open", () => {
    const twoClashesInA = async () => {
      await open("dmp-1");
      await conflictIn(
        "dmp-1",
        { title: "Mine title", description: "Mine A" },
        { title: "Theirs title", description: "Theirs A" },
        10,
      );
      store().chooseConflict("dmp-1", "title", "theirs");
      store().chooseConflict("dmp-1", "description", "mine");
    };

    it("keeps picks on clashes it didn't touch, resets only the one it changed, merges the rest", async () => {
      await twoClashesInA();
      vi.useFakeTimers();
      const save = vi.spyOn(dmpsApi, "saveDraft");
      server["dmp-1"] = serverPlan({
        draft: { title: "Theirs title", description: "Theirs A again", language: "th" },
        draft_revision: 12,
      });
      await store().refreshDmp("dmp-1");
      await vi.runAllTimersAsync();
      vi.useRealTimers();

      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 12 });
      expect(item("title")).toMatchObject({ base: "Plan A", mine: "Mine title", theirs: "Theirs title", choice: "theirs" });
      expect(item("description")).toMatchObject({ base: "About A", mine: "Mine A", theirs: "Theirs A again", choice: undefined });
      expect(store().draft).toMatchObject({ title: "Mine title", description: "Mine A", language: "th" });
      expect(store().draftRevision).toBe(12);
      // Unresolved: nothing saved over either side.
      expect(save).not.toHaveBeenCalled();
      expect(store().saveState).toBe("unsaved");
    });

    it("a newer copy of A while B is open changes neither B nor A's picks until A is open again", async () => {
      await twoClashesInA();
      await conflictInB();
      server["dmp-1"] = serverPlan({
        draft: { title: "Theirs title", description: "Theirs A again" },
        draft_revision: 12,
      });
      await store().refreshDmp("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-2", revision: 20 });
      expect(item("title")?.choice).toBe("theirs"); // B's title pick
      expect(store().draft.title).toBe("Mine B");

      await open("dmp-1");
      expect(store().conflict).toMatchObject({ dmpId: "dmp-1", revision: 12 });
      expect(item("title")?.choice).toBe("theirs");
      expect(item("description")?.choice).toBeUndefined();
      expect(await store().applyConflicts("dmp-1", 10)).toBe("stale");
    });
  });

  describe("recovery after the page reloads", () => {
    afterEach(() => {
      vi.resetModules();
    });

    it("re-detects A's clash from the kept draft and the server's copy now; B's edits stay B's; nobody else's", async () => {
      const { setSessionUserId } = await import("@/config/current-user");
      setSessionUserId("u1");
      // A: a clash on its description, with a pick (which isn't kept).
      await conflictInA();
      // B: an unsaved title, its save still out when the session ends.
      await open("dmp-2");
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(new Promise(() => {}));
      store().setField("dmp-2", "title", "Mine B");
      void store().flushDraft("dmp-2");
      // The session ends with both unsaved; both are kept on this device.
      setSessionUserId(null);

      // Meanwhile the other session saved A again; B didn't move.
      const serverNow: Record<string, ServerDmp> = {
        "dmp-1": serverPlan({ draft: { title: "Plan A", description: "Theirs A v2", language: "th" }, draft_revision: 12 }),
        "dmp-2": planB(),
      };

      // The page reloads: a fresh store, with nothing in memory.
      vi.resetModules();
      const fresh = await import("@/store/dmpStore");
      const user = await import("@/config/current-user");
      const api = (await import("@/api/dmpsApi")).dmpsApi;
      vi.spyOn(api, "get").mockImplementation(async (id) => serverNow[id]);
      vi.spyOn(api, "list").mockResolvedValue([]);
      const saveDraft = vi.spyOn(api, "saveDraft");
      const s = () => fresh.useDmpStore.getState();
      const openFresh = async (id: string) => {
        s().openDmp(id);
        await vi.waitFor(() => expect(s().opening).toBe(false));
      };
      expect(s().openDmpId).toBeNull();
      expect(s().conflict).toBeNull();

      // Someone else on this device: nothing of u1's.
      user.setSessionUserId("u2");
      await openFresh("dmp-1");
      expect(s().draft.description).toBe("Theirs A v2");
      expect(s().conflict).toBeNull();
      user.setSessionUserId(null);

      // u1 again: A's kept edit against A's server copy now.
      user.setSessionUserId("u1");
      await openFresh("dmp-1");
      expect(s().conflict).toMatchObject({ dmpId: "dmp-1", revision: 12 });
      expect(s().conflict?.items).toHaveLength(1);
      expect(s().conflict?.items[0]).toMatchObject({
        key: "description",
        base: "About A",
        mine: "Mine A",
        theirs: "Theirs A v2",
        choice: undefined,
      });
      expect(s().draft).toMatchObject({ title: "Plan A", description: "Mine A", language: "th" });
      expect(s().draft.title).not.toBe("Mine B");
      expect(s().draftRevision).toBe(12);
      expect(s().saveState).toBe("unsaved");
      expect(saveDraft).not.toHaveBeenCalled();

      // B: its own kept title, no clash, nothing of A's.
      saveDraft.mockResolvedValue({ draft_revision: 10, draft: {} });
      await openFresh("dmp-2");
      expect(s().conflict).toBeNull();
      expect(s().draft.title).toBe("Mine B");
      expect(s().draft.description).toBeUndefined();
      await s().flushDraft("dmp-2");
      expect(saveDraft).toHaveBeenCalledWith("dmp-2", expect.objectContaining({ title: "Mine B" }), 9);
      expect(saveDraft.mock.calls.every(([id]) => id === "dmp-2")).toBe(true);

      // Back on A: resolved against the server's revision now.
      await openFresh("dmp-1");
      s().chooseConflict("dmp-1", "description", "theirs");
      saveDraft.mockResolvedValueOnce({ draft_revision: 13, draft: {} });
      expect(await s().applyConflicts("dmp-1", 12)).toBe("applied");
      expect(saveDraft).toHaveBeenLastCalledWith("dmp-1", expect.objectContaining({ description: "Theirs A v2", language: "th" }), 12);
      user.setSessionUserId(null);
    });
  });
});

// ---------------------------------------------------------------------------
// Audit fix F-1: an AI redraft's base is its own plan's draft (Phase 1).
// ---------------------------------------------------------------------------

describe("AI redraft keeps to its own plan's draft (audit F-1)", () => {
  type Run = Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>;
  type Saved = { draft_revision: number; draft: Record<string, unknown> };
  /** The AI's redraft of A, as the server holds it once the run is done. */
  const aiDraft = { title: "AI title", description: "AI desc" };

  /**
   * Every save, by plan, with what was sent. Answers in order; A's first
   * save can be held back to switch plans while it's out.
   */
  const recordSaves = (holdFirstOfA?: Promise<Saved>) => {
    const sent: { dmpId: string; draft: Record<string, unknown>; revision: number }[] = [];
    let heldUsed = false;
    const revisions: Record<string, number> = { "dmp-1": 3, "dmp-2": 9 };
    vi.spyOn(dmpsApi, "saveDraft").mockImplementation(async (dmpId, draft, revision) => {
      sent.push({ dmpId, draft: { ...(draft as Record<string, unknown>) }, revision });
      if (dmpId === "dmp-1" && holdFirstOfA && !heldUsed) {
        heldUsed = true;
        return holdFirstOfA;
      }
      revisions[dmpId] = Math.max(revisions[dmpId], revision) + 1;
      return { draft_revision: revisions[dmpId], draft: {} };
    });
    const of = (id: string) => sent.filter((s) => s.dmpId === id);
    return { sent, of };
  };

  const startRedraft = () => {
    const run = deferred<Run>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValue(run.promise);
    const redraft = store().analyzeProposal({ projectId: "p1", fileId: "f1", replace: "dmp-1" });
    return { run, redraft };
  };

  /** The AI finishes: the server now holds its redraft of A. */
  const aiAnswers = async (run: ReturnType<typeof deferred<Run>>, redraft: Promise<unknown>) => {
    server["dmp-1"] = serverPlan({ draft: aiDraft, draft_revision: 50 });
    run.resolve({ dmpId: "dmp-1" } as Run);
    await redraft;
  };

  const noValueOf = (draft: Record<string, unknown>, ...values: string[]) =>
    values.forEach((v) => expect(Object.values(draft)).not.toContain(v));

  it("control (F20): no switch — the AI's fields stay, what was typed during the run goes on top", async () => {
    await open("dmp-1");
    const saves = recordSaves();
    const { run, redraft } = startRedraft();
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    store().setField("dmp-1", "ethical_issues_description" as never, "Typed during run" as never);
    await aiAnswers(run, redraft);
    // The merged draft is saved now, not after the typing pause.
    expect(await store().flushDraft("dmp-1")).toBe(true);
    expect(store().draftRevision).toBeGreaterThan(50);

    expect(store().draft).toMatchObject({ ...aiDraft, ethical_issues_description: "Typed during run" });
    const last = saves.of("dmp-1").at(-1)!;
    expect(last.draft).toMatchObject({ ...aiDraft, ethical_issues_description: "Typed during run" });
    expect(last.revision).toBe(50);
  });

  it("control: A → B → A after A's pre-run save finished — same result", async () => {
    await open("dmp-1");
    const saves = recordSaves();
    const { run, redraft } = startRedraft();
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    await open("dmp-2");
    await open("dmp-1");
    store().setField("dmp-1", "ethical_issues_description" as never, "Typed during run" as never);
    await aiAnswers(run, redraft);
    // The merged draft is saved now, not after the typing pause.
    expect(await store().flushDraft("dmp-1")).toBe(true);
    expect(store().draftRevision).toBeGreaterThan(50);

    expect(store().draft).toMatchObject({ ...aiDraft, ethical_issues_description: "Typed during run" });
    expect(saves.of("dmp-1").at(-1)!.draft).toMatchObject({ ...aiDraft, ethical_issues_description: "Typed during run" });
  });

  it("A → B while A's pre-run save is out, edits in both during the run: each plan saves only its own", async () => {
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed in A before"); // what the pre-run save sends
    const firstSave = deferred<Saved>();
    const saves = recordSaves(firstSave.promise);
    const { run, redraft } = startRedraft();
    await vi.waitFor(() => expect(saves.of("dmp-1")).toHaveLength(1));

    // The person looks at B while A saves, and edits B.
    await open("dmp-2");
    store().setField("dmp-2", "description", "Typed in B");
    firstSave.resolve({ draft_revision: 4, draft: {} });
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());

    // Back to A during the run (B's edit saves as B leaves), and edits A.
    await open("dmp-1");
    await vi.waitFor(() => expect(saves.of("dmp-2").length).toBeGreaterThan(0));
    store().setField("dmp-1", "ethical_issues_description" as never, "Typed in A during run" as never);
    await aiAnswers(run, redraft);
    // The merged draft is saved now, not after the typing pause.
    expect(await store().flushDraft("dmp-1")).toBe(true);
    expect(store().draftRevision).toBeGreaterThan(50);

    // A, in the store and as sent: the AI's redraft, plus A's own edit.
    const expectedA = { ...aiDraft, ethical_issues_description: "Typed in A during run" };
    expect(store().draft).toMatchObject(expectedA);
    const lastA = saves.of("dmp-1").at(-1)!;
    expect(lastA.draft).toMatchObject(expectedA);
    expect(lastA.revision).toBe(50);
    // Nothing of B, and none of A's text from before the run, ever sent as A after it.
    saves.of("dmp-1").forEach((s) => noValueOf(s.draft, "Typed in B", "Plan B"));
    noValueOf(lastA.draft, "Plan A", "Typed in A before");

    // B, as sent: B's own draft only.
    saves.of("dmp-2").forEach((s) => {
      expect(s.draft).toMatchObject({ title: "Plan B", description: "Typed in B" });
      noValueOf(s.draft, "AI title", "AI desc", "Typed in A during run", "Typed in A before", "Plan A");
    });
    await open("dmp-2");
    expect(store().draft).toMatchObject({ title: "Plan B", description: "Typed in B" });
    expect(store().draft).not.toHaveProperty("ethical_issues_description");
  });

  it("A parked (A → B) when the session ends during its pre-run save: no redraft either", async () => {
    setSessionUserId("u1");
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed in A before");
    const firstSave = deferred<Saved>();
    const saves = recordSaves(firstSave.promise);
    const { redraft } = startRedraft();
    let outcome: string | null = null;
    void redraft.then(
      () => (outcome = "redrafted"),
      (err: Error) => (outcome = err.message),
    );
    await vi.waitFor(() => expect(saves.of("dmp-1")).toHaveLength(1));
    await open("dmp-2"); // A is parked now, its save still out

    setSessionUserId(null);
    firstSave.resolve({ draft_revision: 4, draft: {} });

    await vi.waitFor(() =>
      expect(outcome !== null || vi.mocked(aiStream.analyzeProposalStream).mock.calls.length > 0).toBe(true),
    );
    expect(aiStream.analyzeProposalStream).not.toHaveBeenCalled();
    expect(outcome).toBe("The plan was closed, so it wasn't redrafted.");
    expect(saves.of("dmp-1")).toHaveLength(1);
  });

  it("A's session ends during its pre-run save: no redraft is asked for, nothing more is saved", async () => {
    setSessionUserId("u1");
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed in A before");
    const firstSave = deferred<Saved>();
    const saves = recordSaves(firstSave.promise);
    const { redraft } = startRedraft();
    let outcome: string | null = null;
    void redraft.then(
      () => (outcome = "redrafted"),
      (err: Error) => (outcome = err.message),
    );
    await vi.waitFor(() => expect(saves.of("dmp-1")).toHaveLength(1));

    setSessionUserId(null); // signed out: every plan's session ends
    firstSave.resolve({ draft_revision: 4, draft: {} });

    // Either it stops, or (wrongly) it goes on to ask the AI.
    await vi.waitFor(() =>
      expect(outcome !== null || vi.mocked(aiStream.analyzeProposalStream).mock.calls.length > 0).toBe(true),
    );
    expect(aiStream.analyzeProposalStream).not.toHaveBeenCalled();
    expect(outcome).not.toBe("redrafted");
    expect(saves.sent).toHaveLength(1);
    expect(store().openDmpId).toBeNull();
    expect(store().draft).toEqual({});
  });
});

// ---------------------------------------------------------------------------
// Audit fixes F-3, F-4, F-5 (Phase 3): what finishes after the person moved on.
// ---------------------------------------------------------------------------

describe("work finishing after the person moved to another plan (audit F-3/F-4/F-5)", () => {
  type Saved = { draft_revision: number; draft: Record<string, unknown> };
  const toasts = () => vi.spyOn(useToastStore.getState(), "toast");
  const titles = (spy: ReturnType<typeof toasts>) => spy.mock.calls.map(([t]) => t.title);

  describe("F-3 starting a plan by hand", () => {
    it("control: nobody moved — the new plan opens", async () => {
      server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", title: "New", draft: { title: "New", language: "th" }, draft_revision: 1 });
      vi.spyOn(dmpsApi, "create").mockResolvedValueOnce(server["dmp-3"]);
      expect(await store().startManual("p1")).toBe("dmp-3");
      expect(openId()).toBe("dmp-3");
    });

    it("the person opened B while it was being made: B stays open, the new plan is listed", async () => {
      const created = deferred<ServerDmp>();
      vi.spyOn(dmpsApi, "create").mockReturnValueOnce(created.promise);
      const starting = store().startManual("p1");
      await open("dmp-2");
      store().setField("dmp-2", "description", "Typed in B");
      server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", title: "New", draft: { title: "New", language: "th" }, draft_revision: 1 });
      created.resolve(server["dmp-3"]);

      expect(await starting).toBe("dmp-3");
      expect(openId()).toBe("dmp-2");
      expect(store().draft).toMatchObject({ title: "Plan B", description: "Typed in B" });
      expect(store().dmps.some((d) => d.dmp_id === "dmp-3")).toBe(true);
    });

    it("…or when the person closed A meanwhile: nothing is opened, the new plan is listed", async () => {
      await open("dmp-1");
      const created = deferred<ServerDmp>();
      vi.spyOn(dmpsApi, "create").mockReturnValueOnce(created.promise);
      const starting = store().startManual("p1");
      expect(store().releasePlan("dmp-1")).toBe(true); // e.g. the editor was left
      server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", title: "New", draft: { title: "New", language: "th" }, draft_revision: 1 });
      created.resolve(server["dmp-3"]);

      expect(await starting).toBe("dmp-3");
      expect(openId()).toBeNull();
      expect(store().dmps.some((d) => d.dmp_id === "dmp-3")).toBe(true);
    });

    it("…and after A → B → A too: A stays open, as the person left it", async () => {
      await open("dmp-1");
      const created = deferred<ServerDmp>();
      vi.spyOn(dmpsApi, "create").mockReturnValueOnce(created.promise);
      const starting = store().startManual("p1");
      await open("dmp-2");
      await open("dmp-1");
      server["dmp-3"] = serverPlan({ dmp_id: "dmp-3", title: "New", draft: { title: "New", language: "th" }, draft_revision: 1 });
      created.resolve(server["dmp-3"]);

      expect(await starting).toBe("dmp-3");
      expect(openId()).toBe("dmp-1");
      expect(store().draft.title).toBe("Plan A");
    });
  });

  describe("F-4 notices name the plan when it isn't the one open", () => {
    it("archived elsewhere: 'This plan…' while it's open (control); by name once B is open", async () => {
      await open("dmp-1");
      const spy = toasts();
      // As the server has it once archived elsewhere.
      const archived = (id: string) => {
        server[id] = { ...server[id], archived_at: "2026-12-19T00:00:00Z" } as ServerDmp;
        return new ApiError({ status: 409, code: "plan_archived", message: "archived" });
      };
      vi.spyOn(dmpsApi, "saveDraft").mockImplementationOnce(async () => {
        throw archived("dmp-1");
      });
      store().setField("dmp-1", "description", "Typed in A");
      await store().flushDraft("dmp-1");
      expect(titles(spy)).toEqual(["This plan was archived"]);

      spy.mockClear();
      await open("dmp-2");
      const save = deferred<Saved>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      store().setField("dmp-2", "description", "Typed in B");
      await open("dmp-1"); // leaving B saves it, with B parked
      save.reject(archived("dmp-2"));
      // (A, archived with its edits still on it, may report its own save too.)
      await vi.waitFor(() => expect(titles(spy)).toContain("\u201cPlan B\u201d was archived"));
      expect(titles(spy)).not.toContain("This plan was archived");
    });

    it("a parked plan's failed save is named; the open plan's isn't (control)", async () => {
      await open("dmp-1");
      const spy = toasts();
      vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(new Error("offline"));
      store().setField("dmp-1", "description", "Typed in A");
      await store().flushDraft("dmp-1");
      expect(titles(spy)).toEqual(["Your changes weren't saved"]);

      spy.mockClear();
      const save = deferred<Saved>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      store().setField("dmp-1", "description", "Typed in A again");
      store().setField("dmp-1", "title", "Plan A, renamed"); // not saved yet
      await open("dmp-2"); // leaving A saves it
      save.reject(new Error("offline"));
      await vi.waitFor(() => expect(spy).toHaveBeenCalled());
      expect(titles(spy)).toEqual(["Your changes weren't saved \u2014 Plan A, renamed"]);
    });

    it("A's submit failing after the person opened B is named", async () => {
      await open("dmp-1");
      store().setField("dmp-1", "description", "Typed in A");
      const save = deferred<Saved>();
      vi.spyOn(dmpsApi, "saveDraft").mockReturnValueOnce(save.promise);
      const submit = deferred<ServerDmp>();
      vi.spyOn(dmpsApi, "submit").mockReturnValueOnce(submit.promise);
      const spy = toasts();
      const submitting = store().submitForApproval("dmp-1");
      await vi.waitFor(() => expect(dmpsApi.saveDraft).toHaveBeenCalled());
      await open("dmp-2");
      save.resolve({ draft_revision: 4, draft: {} });
      await vi.waitFor(() => expect(dmpsApi.submit).toHaveBeenCalled());
      submit.reject(new Error("refused"));
      expect(await submitting).toBe(false);
      expect(titles(spy)).toEqual(["The plan wasn't submitted \u2014 Plan A"]);
    });

    it("A's reworded field: named once B is open, and no Try again that would do nothing", async () => {
      await open("dmp-1");
      vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
      const spy = toasts();
      const run = vi.spyOn(aiStream, "runAiAction");

      // Control: still on A.
      run.mockRejectedValueOnce(new Error("offline"));
      await store().regenerateField("dmp-1", "description", "Description", { kind: "formal" });
      expect(spy.mock.calls.at(-1)![0]).toMatchObject({ title: "Couldn't regenerate Description" });
      expect(spy.mock.calls.at(-1)![0].action).toBeDefined();

      const done = deferred<Awaited<ReturnType<typeof aiStream.runAiAction>>>();
      run.mockReturnValueOnce(done.promise);
      const ok = store().regenerateField("dmp-1", "description", "Description", { kind: "formal" });
      await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
      await open("dmp-2");
      done.resolve({} as never);
      await ok;
      expect(spy.mock.calls.at(-1)![0].title).toBe("Description: suggestion ready \u2014 Plan A");

      await open("dmp-1");
      const failed = deferred<Awaited<ReturnType<typeof aiStream.runAiAction>>>();
      run.mockReturnValueOnce(failed.promise);
      const bad = store().regenerateField("dmp-1", "description", "Description", { kind: "formal" });
      await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(3));
      await open("dmp-2");
      failed.reject(new Error("offline"));
      await bad;
      const last = spy.mock.calls.at(-1)![0];
      expect(last.title).toBe("Couldn't regenerate Description \u2014 Plan A");
      expect(last.action).toBeUndefined();
    });
  });

  describe("F-5 what a checklist answer reports", () => {
    it("saved for A while the checklist moved to B: reported saved, A has it, B's answers untouched", async () => {
      useAuthStore.setState({ userId: "user-1" });
      server["dmp-1"] = planA({ ethical_issues_exist: false });
      useDccStore.setState({ dmpId: "dmp-1", mode: "local", answers: {}, suggestions: {}, status: "ready" });
      // A's draft is saved as usual on the switch: the same person, still signed in.
      vi.spyOn(dmpsApi, "saveDraft").mockImplementation(async (_id, draft, revision) => ({ draft_revision: revision + 1, draft }));
      await open("dmp-1");
      const saved = deferred<unknown>();
      const { dccApi } = await import("@/api/dccApi");
      vi.mocked(dccApi.save).mockReturnValueOnce(saved.promise as never);
      vi.mocked(dccApi.load).mockResolvedValueOnce({ mode: "local", answers: [], suggestions: [] } as never);

      const choosing = useDccStore.getState().choose("4.1", ["a"], { confirm: async () => true });
      await vi.waitFor(() => expect(dccApi.save).toHaveBeenCalled());
      await open("dmp-2");
      await useDccStore.getState().load("dmp-2");
      saved.resolve({ item_id: "4.1", status: "answered", option_ids: ["a"] });

      expect(await choosing).toBe("saved");
      expect(vi.mocked(dccApi.save).mock.calls.at(-1)![0]).toBe("dmp-1");
      expect(useDccStore.getState().dmpId).toBe("dmp-2");
      expect(useDccStore.getState().answers).toEqual({});
    });
  });
});
