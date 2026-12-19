import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import {
  buildDmpList,
  draftHasContent,
  saveBeforeSignOut,
  useDmpStore,
  type DmpRecord,
} from "@/store/dmpStore";
import { storageKey } from "@/store/persist";
import { useAuthStore } from "@/store/authStore";
import type { DmpDraft } from "@/types/dmp";
import type { User } from "@/types/user";

const record =(overrides: Partial<DmpRecord> = {}): DmpRecord => {
  const base: DmpRecord = {
    dmp_id: "dmp-1",
    title: "Seeded plan",
    description: "",
    status: "draft",
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    updated_at: new Date("2025-01-02T00:00:00.000Z"),
    dataset_count: 0,
    contributor_count: 0,
    tasks_generated: false,
    versions: [],
    draft: {},
    ...overrides,
  };
  // The payload has to agree with the summary, or "open this plan" tests pass
  // for the wrong reason.
  return { ...base, draft: { title: base.title, ...base.draft } };
};

const listState = (over: Partial<Parameters<typeof buildDmpList>[0]> = {}) => ({
  dmps: [record()],
  draft: {} as DmpDraft,
  status: "draft" as const,
  openDmpId: null,
  draftCreatedAt: new Date("2025-02-01T00:00:00.000Z"),
  draftUpdatedAt: new Date("2025-02-02T00:00:00.000Z"),
  tasksGenerated: false,
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  useDmpStore.setState({
    dmps: [record(), record({ dmp_id: "dmp-2", title: "Other plan" })],
    draft: {},
    openDmpId: null,
    lastActiveDmpId: null,
    status: "draft",
    tasksGenerated: false,
  });
});

describe("draftHasContent", () => {
  it("ignores an empty draft but counts any real content", () => {
    expect(draftHasContent({})).toBe(false);
    expect(draftHasContent({ project_id: "p1" })).toBe(false);
    expect(draftHasContent({ title: "x" })).toBe(true);
    expect(
      draftHasContent({
        contributor: [{ name: "A", role: "r", is_contact: true }],
      }),
    ).toBe(true);
  });
});

describe("buildDmpList", () => {
  it("shows the open draft's edits on its own record, not as a second one", () => {
    const list = buildDmpList(
      listState({
        draft: { title: "Renamed while editing" },
        openDmpId: "dmp-1",
      }),
    );

    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("Renamed while editing");
    // Status and timestamps are the server's, never the browser's.
    expect(list[0].status).toBe("draft");
    expect(list[0].updated_at).toEqual(new Date("2025-01-02T00:00:00.000Z"));
  });

  it("lists only plans the server knows", () => {
    const list = buildDmpList(
      listState({ draft: { title: "Brand new" }, openDmpId: "dmp-new" }),
    );

    expect(list.map((d) => d.dmp_id)).toEqual(["dmp-1"]);
  });

  it("leaves the library alone when the draft is empty", () => {
    const list = buildDmpList(listState({ openDmpId: "dmp-1" }));

    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("Seeded plan");
  });

  it("counts datasets and contributors for the list card", () => {
    const list = buildDmpList(
      listState({
        openDmpId: "dmp-1",
        draft: {
          title: "Counted",
          dataset: [{ dataset_id: "d1" }, { dataset_id: "d2" }] as never,
          contributor: [{ name: "A", role: "r", is_contact: true }] as never,
        },
      }),
    );

    expect(list[0].dataset_count).toBe(2);
    expect(list[0].contributor_count).toBe(1);
  });
});

/** The plan as the server returns it. */
const serverPlan = (overrides: Partial<ServerDmp> = {}): ServerDmp => ({
  object: "dmp",
  dmp_id: "dmp-1",
  project_id: "p1",
  title: "Seeded plan",
  description: "",
  language: "eng",
  status: "draft",
  plan_mode: "institutional",
  active_version: null,
  created_at: "2025-01-01T00:00:00.000Z",
  updated_at: "2025-01-03T00:00:00.000Z",
  archived_at: null,
  researcher: { user_id: "u1", name: "Aran" },
  draft: { title: "Seeded plan" },
  draft_revision: 3,
  versions: [],
  ...overrides,
});

describe("opening and closing a plan", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the cached copy at once, then the server's", async () => {
    const get = vi
      .spyOn(dmpsApi, "get")
      .mockResolvedValue(serverPlan({ dmp_id: "dmp-2", draft: { title: "From the server" } }));

    useDmpStore.getState().openDmp("dmp-2");
    expect(useDmpStore.getState().openDmpId).toBe("dmp-2");
    expect(useDmpStore.getState().draft.title).toBe("Other plan");

    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    expect(get).toHaveBeenCalledWith("dmp-2");
    expect(useDmpStore.getState().draft.title).toBe("From the server");
    expect(useDmpStore.getState().draftRevision).toBe(3);
  });

  it("archives a plan that was never submitted, never deletes it", async () => {
    const archive = vi
      .spyOn(dmpsApi, "archive")
      .mockResolvedValue(serverPlan({ archived_at: "2025-03-01T00:00:00.000Z" }));
    useDmpStore.setState({ openDmpId: "dmp-1", lastActiveDmpId: "dmp-1", draft: { title: "Set aside" } });

    expect(await useDmpStore.getState().closeDraft("dmp-1")).toBe("archived");

    expect(archive).toHaveBeenCalledWith("dmp-1");
    const kept = useDmpStore.getState().dmps.find((d) => d.dmp_id === "dmp-1");
    expect(kept?.archived_at).toBeInstanceOf(Date);
    expect(useDmpStore.getState().openDmpId).toBeNull();
    // A plan set aside isn't one to "continue".
    expect(useDmpStore.getState().lastActiveDmpId).toBeNull();
    expect(useDmpStore.getState().draft).toEqual({});
  });

  it("keeps the plan open when the server refuses", async () => {
    vi.spyOn(dmpsApi, "archive").mockRejectedValue(new Error("offline"));
    useDmpStore.setState({ openDmpId: "dmp-1", draft: { title: "Still here" } });

    expect(await useDmpStore.getState().closeDraft("dmp-1")).toBe("kept");
    expect(useDmpStore.getState().openDmpId).toBe("dmp-1");
    expect(useDmpStore.getState().draft.title).toBe("Still here");
  });
});

describe("saving the draft", () => {
  afterEach(() => vi.restoreAllMocks());

  it("rebases on a conflict: their fields, then the ones changed here", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      serverPlan({ draft: { title: "Seeded plan", description: "old" } }),
    );
    useDmpStore.getState().openDmp("dmp-1");
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));

    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockRejectedValueOnce(
        new ApiError({
          status: 409,
          code: "draft_conflict",
          message: "The draft changed since your last read",
          details: {
            draft: { title: "Seeded plan", description: "theirs", language: "tha" },
            draft_revision: 7,
          },
        }),
      )
      .mockResolvedValueOnce({ draft_revision: 8, draft: {} });

    useDmpStore.getState().setField("dmp-1", "title", "Mine");
    expect(await useDmpStore.getState().flushDraft("dmp-1")).toBe(true);

    expect(save).toHaveBeenLastCalledWith(
      "dmp-1",
      // Their "tha" comes back in the form's format.
      expect.objectContaining({ title: "Mine", description: "theirs", language: "th" }),
      7,
    );
    expect(useDmpStore.getState().draftRevision).toBe(8);
    expect(useDmpStore.getState().saveState).toBe("saved");
  });
});

describe("autosave with a half-filled item", () => {
  afterEach(() => vi.restoreAllMocks());

  // The server's own rule, as it answered in the real run: a contributor
  // needs a name before it can be stored.
  const fakeServer = () => {
    let revision = 0;
    return vi
      .spyOn(dmpsApi, "saveDraft")
      .mockImplementation(async (_id, draft) => {
        const i = (draft.contributor ?? []).findIndex((c) => !c.name);
        if (i >= 0)
          throw new ApiError({
            status: 400,
            code: "field_invalid",
            param: `/draft/contributor/${i}/name`,
            message: "String must contain at least 1 character(s)",
          });
        revision += 1;
        return { draft_revision: revision, draft: {} };
      });
  };

  const open = async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      serverPlan({ draft: { title: "Plan" }, draft_revision: 0 }),
    );
    useDmpStore.getState().openDmp("dmp-1");
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
  };

  it("saves everything else, holds the item back, and says which", async () => {
    await open();
    const save = fakeServer();
    useDmpStore.getState().addContributor("dmp-1");
    useDmpStore.getState().setField("dmp-1", "description", "Typed elsewhere");

    expect(await useDmpStore.getState().flushDraft("dmp-1")).toBe(true);
    const sent = save.mock.lastCall![1];
    expect(sent.description).toBe("Typed elsewhere");
    // Left out, not sent empty: the server refuses an empty list.
    expect("contributor" in sent).toBe(false);
    const state = useDmpStore.getState();
    expect(state.saveState).toBe("saved");
    expect(state.heldBack).toEqual([
      { label: "Contributor 1", reason: "add a name" },
    ]);
    // Still on screen: holding back never drops what was typed.
    expect(state.draft.contributor).toHaveLength(1);
  });

  it("doesn't resend the held item until it's edited", async () => {
    await open();
    const save = fakeServer();
    useDmpStore.getState().addContributor("dmp-1");
    await useDmpStore.getState().flushDraft("dmp-1");
    save.mockClear();

    useDmpStore.getState().setField("dmp-1", "description", "More typing");
    await useDmpStore.getState().flushDraft("dmp-1");
    // One request, not a refusal followed by a retry.
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("saves the item once it's complete", async () => {
    await open();
    const save = fakeServer();
    useDmpStore.getState().addContributor("dmp-1");
    await useDmpStore.getState().flushDraft("dmp-1");

    const id = useDmpStore.getState().draft.contributor![0].contributor_id!;
    useDmpStore.getState().updateContributor("dmp-1", id, { name: "Somchai" });
    await useDmpStore.getState().flushDraft("dmp-1");

    expect(save.mock.lastCall![1].contributor?.[0].name).toBe("Somchai");
    expect(useDmpStore.getState().heldBack).toEqual([]);
    expect(useDmpStore.getState().saveState).toBe("saved");
  });

  it("still reports failures that aren't about one item", async () => {
    await open();
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValue(
      new ApiError({ status: 500, code: "internal", message: "Server error" }),
    );
    useDmpStore.getState().setField("dmp-1", "title", "Changed");
    expect(await useDmpStore.getState().flushDraft("dmp-1")).toBe(false);
    expect(useDmpStore.getState().saveState).toBe("error");
  });
});

describe("adding a contributor from the signed-in user's profile", () => {
  const me = {
    user_id: "u-aran",
    title: "Dr.",
    name: "Aran",
    surname: "Suksai",
    email: "aran@example.edu",
    orcid: "0000-0002-1825-0097",
    role: "researcher",
    ai_token_limit: 0,
    ai_token_used: 0,
  } as User;

  beforeEach(() => {
    useAuthStore.setState({ user: me, userId: "u-aran" });
    // The editor's actions only change the plan open in it.
    useDmpStore.setState({ openDmpId: "dmp-1" });
  });

  it("adds them, linked to their account, as the primary contact", () => {
    expect(useDmpStore.getState().addContributorFromProfile("dmp-1")).toBe(true);
    const [added] = useDmpStore.getState().draft.contributor ?? [];
    expect(added).toMatchObject({
      user_id: "u-aran",
      title: "Dr.",
      name: "Aran",
      surname: "Suksai",
      email: "aran@example.edu",
      orcid: "0000-0002-1825-0097",
      role: "Principal Investigator",
      is_contact: true,
    });
    expect(added.contributor_id).toBeTruthy();
  });

  it("leaves the primary contact alone when there already is one", () => {
    useDmpStore.setState({
      draft: {
        contributor: [
          { contributor_id: "c-1", name: "Mali", role: "Data steward", is_contact: true },
        ],
      },
    });
    useDmpStore.getState().addContributorFromProfile("dmp-1");
    const list = useDmpStore.getState().draft.contributor ?? [];
    expect(list).toHaveLength(2);
    expect(list.filter((c) => c.is_contact).map((c) => c.contributor_id)).toEqual(["c-1"]);
  });

  it("doesn't add them twice", () => {
    useDmpStore.setState({
      draft: {
        contributor: [
          { contributor_id: "c-1", name: "Aran", role: "PI", is_contact: true, user_id: "u-aran" },
        ],
      },
    });
    expect(useDmpStore.getState().addContributorFromProfile("dmp-1")).toBe(false);
    expect(useDmpStore.getState().draft.contributor).toHaveLength(1);
  });

  it("does nothing when nobody is signed in", () => {
    useAuthStore.setState({ user: null, userId: null });
    expect(useDmpStore.getState().addContributorFromProfile("dmp-1")).toBe(false);
    expect(useDmpStore.getState().draft.contributor ?? []).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Audit 2026-12-16: autosave must never lose or cross-wire edits.
// ---------------------------------------------------------------------------

/** A promise you settle by hand, to hold a request in flight. */
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const plans: Record<string, ServerDmp> = {
  "dmp-1": serverPlan({ dmp_id: "dmp-1", draft: { title: "Plan A" }, draft_revision: 3 }),
  "dmp-2": serverPlan({ dmp_id: "dmp-2", draft: { title: "Plan B" }, draft_revision: 9 }),
};

// Editor sessions live at module level: end them between tests, so one
// test's pending saves or clashes never reach the next.
afterEach(() => {
  useDmpStore.getState().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null });
});

const openPlan = async (id: string) => {
  useDmpStore.getState().openDmp(id);
  await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
};

describe("switching plans while a save is pending (F1)", () => {
  beforeEach(() => {
    vi.spyOn(dmpsApi, "get").mockImplementation(async (id) => plans[id]);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("still saves the old plan's typing when the debounce fires after the switch", async () => {
    await openPlan("dmp-1");
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockResolvedValue({ draft_revision: 4, draft: {} });
    vi.useFakeTimers();
    useDmpStore.getState().setField("dmp-1", "title", "Typed in A");
    useDmpStore.getState().openDmp("dmp-2");
    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(
      "dmp-1",
      expect.objectContaining({ title: "Typed in A" }),
      3,
    );
    const state = useDmpStore.getState();
    expect(state.openDmpId).toBe("dmp-2");
    expect(state.draft.title).toBe("Plan B");
    expect(state.draftRevision).toBe(9);
    expect(state.saveState).toBe("saved");
  });

  it("keeps the old plan's save result out of the new plan's state", async () => {
    await openPlan("dmp-1");
    const inflight = deferred<{ draft_revision: number; draft: object }>();
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockReturnValueOnce(inflight.promise as never);
    useDmpStore.getState().setField("dmp-1", "title", "Typed in A");
    const flushed = useDmpStore.getState().flushDraft("dmp-1");
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));

    await openPlan("dmp-2");
    inflight.resolve({ draft_revision: 4, draft: {} });
    expect(await flushed).toBe(true);

    const state = useDmpStore.getState();
    expect(state.openDmpId).toBe("dmp-2");
    expect(state.draftRevision).toBe(9);
    expect(state.saveState).toBe("saved");
    // Nothing was sent for B: it has no edits.
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("reopens the old plan with its saved revision, not the stale cached one", async () => {
    await openPlan("dmp-1");
    vi.spyOn(dmpsApi, "saveDraft").mockResolvedValue({ draft_revision: 4, draft: {} });
    useDmpStore.getState().setField("dmp-1", "title", "Typed in A");
    await openPlan("dmp-2");
    await vi.waitFor(() =>
      expect(dmpsApi.saveDraft).toHaveBeenCalledTimes(1),
    );
    // The server now has A at revision 4.
    plans["dmp-1"] = serverPlan({ dmp_id: "dmp-1", draft: { title: "Typed in A" }, draft_revision: 4 });
    await openPlan("dmp-1");
    expect(useDmpStore.getState().draft.title).toBe("Typed in A");
    expect(useDmpStore.getState().draftRevision).toBe(4);
    plans["dmp-1"] = serverPlan({ dmp_id: "dmp-1", draft: { title: "Plan A" }, draft_revision: 3 });
  });
});

describe("saves of one plan run one at a time (F22)", () => {
  beforeEach(() => {
    vi.spyOn(dmpsApi, "get").mockImplementation(async (id) => plans[id]);
  });
  afterEach(() => vi.restoreAllMocks());

  it("never sends two PUTs at once, and the second uses the first's revision", async () => {
    await openPlan("dmp-1");
    let inFlight = 0;
    let most = 0;
    let revision = 3;
    const save = vi.spyOn(dmpsApi, "saveDraft").mockImplementation(async (_id, _d, rev) => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      if (rev !== revision)
        throw new ApiError({ status: 409, code: "draft_conflict", message: "stale", details: { draft: {}, draft_revision: revision } });
      revision += 1;
      return { draft_revision: revision, draft: {} };
    });

    useDmpStore.getState().setField("dmp-1", "title", "One");
    const a = useDmpStore.getState().flushDraft("dmp-1");
    // Typed while the first PUT is on its way.
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    useDmpStore.getState().setField("dmp-1", "title", "Two");
    const b = useDmpStore.getState().flushDraft("dmp-1");
    const c = useDmpStore.getState().flushDraft("dmp-1");
    expect(await Promise.all([a, b, c])).toEqual([true, true, true]);

    expect(most).toBe(1);
    expect(save.mock.calls.map((call) => call[2])).toEqual([3, 4]);
    expect(save.mock.lastCall![1].title).toBe("Two");
    expect(useDmpStore.getState().draftRevision).toBe(5);
    expect(useDmpStore.getState().saveState).toBe("saved");
  });
});

describe("refreshing the open plan (F2)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps unsaved typing when the server copy hasn't moved", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
    useDmpStore.getState().setField("dmp-1", "description", "Not saved yet");
    await useDmpStore.getState().refreshDmp("dmp-1");

    expect(useDmpStore.getState().draft.description).toBe("Not saved yet");
    expect(useDmpStore.getState().saveState).toBe("unsaved");
  });

  it("puts unsaved typing on top of a newer server copy", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
    useDmpStore.getState().setField("dmp-1", "description", "Mine");
    vi.mocked(dmpsApi.get).mockResolvedValue(
      // Elsewhere only the title changed: no clash with the description.
      serverPlan({ draft: { title: "Renamed elsewhere" }, draft_revision: 5 }),
    );
    await useDmpStore.getState().refreshDmp("dmp-1");

    const state = useDmpStore.getState();
    expect(state.draft.title).toBe("Renamed elsewhere");
    expect(state.draft.description).toBe("Mine");
    expect(state.draftRevision).toBe(5);
    expect(state.saveState).toBe("unsaved");
  });
});

describe("AI redraft of the open plan (F20)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("saves first, and keeps what was typed while the AI ran", async () => {
    const aiStream = await import("@/api/aiStream");
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
    vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
    const order: string[] = [];
    let revision = 3;
    vi.spyOn(dmpsApi, "saveDraft").mockImplementation(async () => {
      order.push("save");
      revision += 1;
      return { draft_revision: revision, draft: {} };
    });
    const run = deferred<Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockImplementation(() => {
      order.push("analyze");
      return run.promise;
    });

    useDmpStore.getState().setField("dmp-1", "title", "Before the run");
    const redraft = useDmpStore.getState().analyzeProposal({
      projectId: "p1",
      fileId: "f1",
      replace: "dmp-1",
    });
    await vi.waitFor(() => expect(order).toContain("analyze"));
    useDmpStore.getState().setField("dmp-1", "description", "Typed during the run");
    await useDmpStore.getState().flushDraft("dmp-1");

    // The AI's draft lands with a newer revision.
    vi.mocked(dmpsApi.get).mockResolvedValue(
      serverPlan({ draft: { title: "AI title", description: "AI description", language: "tha" }, draft_revision: revision + 1 }),
    );
    run.resolve({ text: "", proposals: [], dmpId: "dmp-1", usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 } });
    await redraft;

    expect(order.slice(0, 2)).toEqual(["save", "analyze"]);
    const state = useDmpStore.getState();
    expect(state.draft.title).toBe("AI title");
    expect(state.draft.description).toBe("Typed during the run");
    expect(state.draft.language).toBe("th");
  });
});

describe("the session ending with unsaved edits (F21)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("cancels the pending save and keeps the edits for the same person to recover", async () => {
    const { setSessionUserId } = await import("@/config/current-user");
    setSessionUserId("u1");
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
    const save = vi.spyOn(dmpsApi, "saveDraft").mockResolvedValue({ draft_revision: 4, draft: {} });
    vi.useFakeTimers();
    useDmpStore.getState().setField("dmp-1", "description", "Typed before expiry");
    setSessionUserId(null);
    await vi.advanceTimersByTimeAsync(2000);
    vi.useRealTimers();
    expect(save).not.toHaveBeenCalled();
    expect(useDmpStore.getState().draft).toEqual({});

    // Someone else signs in: nothing of the first person's shows.
    setSessionUserId("u2");
    useDmpStore.setState({ dmps: [record()] });
    await openPlan("dmp-1");
    expect(useDmpStore.getState().draft.description).toBeUndefined();
    setSessionUserId(null);

    // The same person signs back in and opens the plan: the edits come back.
    setSessionUserId("u1");
    useDmpStore.setState({ dmps: [record()] });
    await openPlan("dmp-1");
    expect(useDmpStore.getState().draft.description).toBe("Typed before expiry");
    expect(useDmpStore.getState().saveState).toBe("unsaved");
    setSessionUserId(null);
  });
});

// ---------------------------------------------------------------------------
// Pre-deploy review: AI redraft merge semantics (A) and recovery (C).
// ---------------------------------------------------------------------------

describe("AI redraft merge policy (review A)", () => {
  afterEach(() => vi.restoreAllMocks());

  /** Opens dmp-1 with `draft`, starts a redraft, and returns its controls. */
  const startRedraft = async (draft: DmpDraft) => {
    const aiStream = await import("@/api/aiStream");
    vi.spyOn(dmpsApi, "get").mockResolvedValue(serverPlan({ draft, draft_revision: 3 }));
    await openPlan("dmp-1");
    vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
    let revision = 3;
    const save = vi.spyOn(dmpsApi, "saveDraft").mockImplementation(async () => {
      revision += 1;
      return { draft_revision: revision, draft: {} };
    });
    const run = deferred<Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValue(run.promise);
    const redraft = useDmpStore
      .getState()
      .analyzeProposal({ projectId: "p1", fileId: "f1", replace: "dmp-1" });
    await vi.waitFor(() => expect(aiStream.analyzeProposalStream).toHaveBeenCalled());
    return {
      save,
      redraft,
      /** The AI's draft lands on the server, newer than anything saved. */
      finish: async (aiDraft: DmpDraft) => {
        vi.mocked(dmpsApi.get).mockResolvedValue(
          serverPlan({ draft: aiDraft, draft_revision: revision + 1 }),
        );
        run.resolve({
          text: "",
          proposals: [],
          dmpId: "dmp-1",
          usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
        });
        await redraft;
      },
      fail: async () => {
        run.reject(new Error("model failed"));
        await redraft.catch(() => undefined);
      },
    };
  };

  it("keeps the person's title when they and the AI both changed it (A → B here, A → C from AI)", async () => {
    const { finish } = await startRedraft({ title: "Research A" });
    useDmpStore.getState().setField("dmp-1", "title", "Research B");
    await useDmpStore.getState().flushDraft("dmp-1");
    await finish({ title: "Research C", description: "From the AI" });

    expect(useDmpStore.getState().draft.title).toBe("Research B");
    expect(useDmpStore.getState().draft.description).toBe("From the AI");
  });

  it("only edits made during the run go on top: untouched fields take the AI's", async () => {
    const { finish } = await startRedraft({ title: "Before", description: "Before" });
    await finish({ title: "AI title", description: "AI description" });
    expect(useDmpStore.getState().draft).toMatchObject({
      title: "AI title",
      description: "AI description",
    });
  });

  it("keeps the AI's outputs alongside an output edited during the run", async () => {
    const before = [{ dataset_id: "d1", title: "Survey" }] as DmpDraft["dataset"];
    const { finish } = await startRedraft({ title: "Plan", dataset: before });
    useDmpStore.getState().setField("dmp-1", "dataset", [{ dataset_id: "d1", title: "Survey, renamed" }] as DmpDraft["dataset"]);
    await finish({
      title: "Plan",
      dataset: [
        { dataset_id: "ai-1", title: "Interviews" },
        { dataset_id: "ai-2", title: "Sensor logs" },
      ] as DmpDraft["dataset"],
    });

    const titles = (useDmpStore.getState().draft.dataset ?? []).map((d) => d.title);
    expect(titles).toEqual(["Survey, renamed", "Interviews", "Sensor logs"]);
  });

  it("leaves the draft whole when the AI fails, edits during the run included", async () => {
    const { fail } = await startRedraft({ title: "Before", description: "Kept" });
    useDmpStore.getState().setField("dmp-1", "title", "Typed during the run");
    await fail();
    await useDmpStore.getState().flushDraft("dmp-1");

    const state = useDmpStore.getState();
    expect(state.draft).toMatchObject({ title: "Typed during the run", description: "Kept" });
    expect(state.saveState).toBe("saved");

    // The run's snapshot is gone: a later refresh merges against what was
    // saved, so the AI-run baseline can't resurrect old edits.
    useDmpStore.getState().setField("dmp-1", "description", "Local");
    vi.mocked(dmpsApi.get).mockResolvedValue(
      serverPlan({ draft: { title: "Renamed elsewhere", description: "Kept" }, draft_revision: 99 }),
    );
    await useDmpStore.getState().refreshDmp("dmp-1");
    expect(useDmpStore.getState().draft).toMatchObject({
      title: "Renamed elsewhere",
      description: "Local",
    });
  });
});

describe("recovering edits across sessions (review C)", () => {
  let setSessionUserId: (id: string | null) => void;
  const unsaved = (user: string) =>
    localStorage.getItem(storageKey(`unsaved/${user}/dmp-1`));

  beforeEach(async () => {
    ({ setSessionUserId } = await import("@/config/current-user"));
    setSessionUserId("u1");
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
  });
  afterEach(() => {
    setSessionUserId(null);
    vi.restoreAllMocks();
  });

  /** The session ends with `description` typed but not saved. */
  const loseSession = () => {
    useDmpStore.getState().setField("dmp-1", "description", "Typed before expiry");
    setSessionUserId(null);
  };

  const signBackIn = async (user: string) => {
    setSessionUserId(user);
    useDmpStore.setState({ dmps: [record()] });
    await openPlan("dmp-1");
  };

  it("saves before signing out, and keeps nothing on the device", async () => {
    const save = vi.spyOn(dmpsApi, "saveDraft").mockResolvedValue({ draft_revision: 4, draft: {} });
    const confirm = vi.fn(() => true);
    useDmpStore.getState().setField("dmp-1", "description", "Saved on the way out");

    expect(await saveBeforeSignOut(confirm)).toBe(true);
    expect(save).toHaveBeenCalledWith("dmp-1", expect.objectContaining({ description: "Saved on the way out" }), 3);
    expect(confirm).not.toHaveBeenCalled();
    setSessionUserId(null);
    expect(unsaved("u1")).toBeNull();
  });

  it("stays signed in with the edits on screen when saving fails and the person cancels", async () => {
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValue(
      new ApiError({ status: 500, code: "internal", message: "Server error" }),
    );
    const confirm = vi.fn(() => false);
    useDmpStore.getState().setField("dmp-1", "description", "Not saved");

    expect(await saveBeforeSignOut(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    const state = useDmpStore.getState();
    expect(state.draft.description).toBe("Not saved");
    // Never shown as saved.
    expect(state.saveState).toBe("error");
  });

  it("drops the edits, everywhere, when the person chooses to discard them", async () => {
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValue(
      new ApiError({ status: 500, code: "internal", message: "Server error" }),
    );
    useDmpStore.getState().setField("dmp-1", "description", "Discarded");

    expect(await saveBeforeSignOut(() => true)).toBe(true);
    setSessionUserId(null);
    expect(unsaved("u1")).toBeNull();
    await signBackIn("u1");
    expect(useDmpStore.getState().draft.description).toBeUndefined();
  });

  it("never shows one person's edits to another on the same browser", async () => {
    loseSession();
    expect(unsaved("u1")).not.toBeNull();

    await signBackIn("u2");
    expect(useDmpStore.getState().draft.description).toBeUndefined();
    expect(unsaved("u2")).toBeNull();
    // Still waiting for its owner.
    expect(unsaved("u1")).not.toBeNull();
    setSessionUserId(null);

    await signBackIn("u1");
    expect(useDmpStore.getState().draft.description).toBe("Typed before expiry");
    expect(unsaved("u1")).toBeNull();
  });

  it("forgets recovered edits after 7 days", async () => {
    loseSession();
    const kept = JSON.parse(unsaved("u1")!);
    kept.at = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem(storageKey("unsaved/u1/dmp-1"), JSON.stringify(kept));

    await signBackIn("u1");
    expect(useDmpStore.getState().draft.description).toBeUndefined();
    expect(unsaved("u1")).toBeNull();
  });

  it("puts recovered edits on top of a server copy that moved on meanwhile", async () => {
    loseSession();
    vi.mocked(dmpsApi.get).mockResolvedValue(
      serverPlan({ draft: { title: "Renamed in another session" }, draft_revision: 7 }),
    );
    await signBackIn("u1");

    const state = useDmpStore.getState();
    expect(state.draft.title).toBe("Renamed in another session");
    expect(state.draft.description).toBe("Typed before expiry");
    expect(state.draftRevision).toBe(7);
    expect(state.saveState).toBe("unsaved");
  });
});

describe("a save refused because the plan was archived elsewhere", () => {
  let setSessionUserId: (id: string | null) => void;
  const unsaved = () => localStorage.getItem(storageKey("unsaved/u1/dmp-1"));
  const archivedPlan = serverPlan({ archived_at: "2025-03-01T00:00:00.000Z" } as Partial<ServerDmp>);

  beforeEach(async () => {
    vi.useFakeTimers();
    ({ setSessionUserId } = await import("@/config/current-user"));
    setSessionUserId("u1");
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plans["dmp-1"]);
    await openPlan("dmp-1");
  });
  afterEach(() => {
    vi.useRealTimers();
    setSessionUserId(null);
    vi.restoreAllMocks();
  });

  const typeAndAutosave = async (text: string) => {
    useDmpStore.getState().setField("dmp-1", "description", text);
    await vi.advanceTimersByTimeAsync(5_000);
  };

  it("stops trying, keeps the edits, and picks up that the plan is archived", async () => {
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockRejectedValue(new ApiError({ status: 409, code: "plan_archived", message: "archived" }));
    vi.mocked(dmpsApi.get).mockResolvedValue(archivedPlan);

    await typeAndAutosave("Typed after the archive");

    const state = useDmpStore.getState();
    expect(save).toHaveBeenCalledTimes(1);
    expect(state.saveState).toBe("unsaved");
    expect(state.draft.description).toBe("Typed after the archive");
    expect(JSON.parse(unsaved()!).draft.description).toBe("Typed after the archive");
    // The plan's record now says archived, for its screen to show.
    expect(state.dmps.find((d) => d.dmp_id === "dmp-1")?.archived_at).toBeDefined();
    // No retry loop.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("saves the kept edits once the plan is unarchived", async () => {
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockRejectedValueOnce(new ApiError({ status: 409, code: "plan_archived", message: "archived" }))
      .mockResolvedValue({ draft_revision: 4, draft: {} });
    vi.mocked(dmpsApi.get).mockResolvedValue(archivedPlan);
    await typeAndAutosave("Kept while archived");

    vi.spyOn(dmpsApi, "unarchive").mockResolvedValue(plans["dmp-1"]);
    vi.mocked(dmpsApi.get).mockResolvedValue(plans["dmp-1"]);
    expect(await useDmpStore.getState().unarchiveDmp("dmp-1")).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);

    expect(save).toHaveBeenLastCalledWith(
      "dmp-1",
      expect.objectContaining({ description: "Kept while archived" }),
      expect.any(Number),
    );
    expect(useDmpStore.getState().saveState).toBe("saved");
    expect(unsaved()).toBeNull();
  });
});

describe("clashes with another session's save (F8)", () => {
  // Saved here: the title, two outputs. Another tab saved over it first.
  const ds = (id: string, more: Record<string, unknown> = {}) => ({
    dataset_id: id,
    title: `Output ${id}`,
    type: "dataset",
    ...more,
  });
  const base = {
    title: "Plan A",
    description: "Shared description",
    language: "eng",
    dataset: [ds("a"), ds("b")],
  };

  /** The 409 the server answers when another session saved first. */
  const theirSave = (draft: Record<string, unknown>, revision = 7) =>
    new ApiError({
      status: 409,
      code: "draft_conflict",
      message: "The draft changed since your last read",
      details: { draft, draft_revision: revision },
    });

  let save: MockInstance<typeof dmpsApi.saveDraft>;

  beforeEach(async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(serverPlan({ draft: base, draft_revision: 3 }) as ServerDmp);
    await openPlan("dmp-1");
    save = vi.spyOn(dmpsApi, "saveDraft");
  });
  afterEach(() => vi.restoreAllMocks());

  /** Edits here, then a save that meets another session's. */
  const clash = async (
    edit: () => void,
    theirs: Record<string, unknown>,
    revision = 7,
  ) => {
    save.mockRejectedValueOnce(theirSave(theirs, revision));
    edit();
    return useDmpStore.getState().flushDraft("dmp-1");
  };

  const conflict = () => useDmpStore.getState().conflict!;
  const store = () => useDmpStore.getState();

  it("shows base, mine and theirs for a field both changed, and saves nothing yet", async () => {
    const ok = await clash(
      () => store().setField("dmp-1", "title", "Title from this tab"),
      { ...base, title: "Title from the other tab" },
    );
    expect(ok).toBe(false);
    expect(save).toHaveBeenCalledTimes(1); // the refused one only
    const view = conflict();
    expect(view.dmpId).toBe("dmp-1");
    expect(view.revision).toBe(7);
    expect(view.items).toEqual([
      expect.objectContaining({
        key: "title",
        base: "Plan A",
        mine: "Title from this tab",
        theirs: "Title from the other tab",
      }),
    ]);
    // Nothing lost meanwhile: the editor has this tab's value.
    expect(store().draft.title).toBe("Title from this tab");
    expect(store().saveState).toBe("unsaved");
    // More typing doesn't send anything either.
    store().setField("dmp-1", "description", "Still typing");
    expect(await store().flushDraft("dmp-1")).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps this tab's value with Keep mine, and saves it against their revision", async () => {
    await clash(() => store().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    save.mockResolvedValueOnce({ draft_revision: 8, draft: {} });
    store().chooseConflict("dmp-1", "title", "mine");
    expect(await store().applyConflicts("dmp-1", 7)).toBe("applied");
    expect(save).toHaveBeenLastCalledWith("dmp-1", expect.objectContaining({ title: "Mine" }), 7);
    expect(store().conflict).toBeNull();
    expect(store().saveState).toBe("saved");
  });

  it("takes the other session's value with Keep theirs", async () => {
    await clash(() => store().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    save.mockResolvedValueOnce({ draft_revision: 8, draft: {} });
    store().chooseConflict("dmp-1", "title", "theirs");
    expect(await store().applyConflicts("dmp-1", 7)).toBe("applied");
    expect(store().draft.title).toBe("Theirs");
    expect(save).toHaveBeenLastCalledWith("dmp-1", expect.objectContaining({ title: "Theirs" }), 7);
  });

  it("decides each clash separately, and leaves parts without a clash merged", async () => {
    await clash(
      () => {
        store().setField("dmp-1", "title", "Mine");
        store().setField("dmp-1", "description", "Mine too");
        store().updateDataset("dmp-1", "a", { title: "A here" });
      },
      {
        ...base,
        title: "Theirs",
        description: "Theirs too",
        // Only they touched the language and output b.
        language: "tha",
        dataset: [ds("a", { title: "A there" }), ds("b", { title: "B there" })],
      },
    );
    expect(conflict().items.map((i) => i.key).sort()).toEqual(["dataset[a].title", "description", "title"]);
    save.mockResolvedValueOnce({ draft_revision: 8, draft: {} });
    store().chooseConflict("dmp-1", "title", "mine");
    store().chooseConflict("dmp-1", "description", "theirs");
    store().chooseConflict("dmp-1", "dataset[a].title", "theirs");
    expect(await store().applyConflicts("dmp-1", 7)).toBe("applied");
    const sent = save.mock.lastCall![1] as Record<string, unknown> & { dataset: { title: string }[] };
    expect(sent.title).toBe("Mine");
    expect(sent.description).toBe("Theirs too");
    // Their language, in the form's format.
    expect(sent.language).toBe("th");
    // Both outputs are there, each with the right title.
    expect(sent.dataset.map((d) => d.title)).toEqual(["A there", "B there"]);
  });

  it("keeps every other output when an output's deletion clashes with an edit", async () => {
    await clash(
      () => store().removeDataset("dmp-1", "b"),
      { ...base, dataset: [ds("a"), ds("b", { title: "B edited there" }), ds("c")] },
    );
    const item = conflict().items[0];
    expect(item.key).toBe("dataset[b]");
    expect(item.mine).toBeUndefined();
    // The edited output stays in the editor until the person decides.
    expect(store().draft.dataset?.map((d) => d.dataset_id)).toEqual(["a", "b", "c"]);
    save.mockResolvedValueOnce({ draft_revision: 8, draft: {} });
    store().chooseConflict("dmp-1", "dataset[b]", "mine");
    await store().applyConflicts("dmp-1", 7);
    // Keep mine = deleted; a and c (theirs) stay.
    expect(store().draft.dataset?.map((d) => d.dataset_id)).toEqual(["a", "c"]);
  });

  it("refuses to apply while a clash has no pick, and changes nothing", async () => {
    await clash(
      () => {
        store().setField("dmp-1", "title", "Mine");
        store().setField("dmp-1", "description", "Mine too");
      },
      { ...base, title: "Theirs", description: "Theirs too" },
    );
    store().chooseConflict("dmp-1", "title", "theirs");
    const before = store().draft;
    expect(await store().applyConflicts("dmp-1", 7)).toBe("unresolved");
    expect(store().draft).toBe(before);
    expect(store().conflict?.items).toHaveLength(2);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("won't apply picks made against an older server copy; re-asks what changed again", async () => {
    await clash(
      () => {
        store().setField("dmp-1", "title", "Mine");
        store().setField("dmp-1", "description", "Mine too");
      },
      { ...base, title: "Theirs", description: "Theirs too" },
    );
    store().chooseAllConflicts("dmp-1", "theirs");
    // Before Apply, the other tab saves again: a new title, same description.
    vi.mocked(dmpsApi.get).mockResolvedValue(
      serverPlan({ draft: { ...base, title: "Theirs, again", description: "Theirs too" }, draft_revision: 9 }) as ServerDmp,
    );
    await store().refreshDmp("dmp-1");

    // The screen's picks were for revision 7.
    expect(await store().applyConflicts("dmp-1", 7)).toBe("stale");
    const view = conflict();
    expect(view.revision).toBe(9);
    const title = view.items.find((i) => i.key === "title")!;
    expect(title.theirs).toBe("Theirs, again");
    expect(title.base).toBe("Plan A"); // still the value before either side
    expect(title.choice).toBeUndefined(); // the old pick doesn't carry over
    expect(view.items.find((i) => i.key === "description")?.choice).toBe("theirs");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("comes back with what's new when the server moves on during Apply", async () => {
    await clash(() => store().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    store().chooseConflict("dmp-1", "title", "mine");
    save.mockRejectedValueOnce(theirSave({ ...base, title: "Theirs", description: "Changed meanwhile" }, 8));
    store().setField("dmp-1", "description", "Mine meanwhile");
    expect(await store().applyConflicts("dmp-1", 7)).toBe("conflict");
    expect(conflict().items.map((i) => i.key)).toEqual(["description"]);
    expect(conflict().revision).toBe(8);
    // The title pick was applied: it's in the editor.
    expect(store().draft.title).toBe("Mine");
  });

  it("keeps a clash with its own plan across switching plans", async () => {
    await clash(() => store().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    vi.mocked(dmpsApi.get).mockImplementation(async (id) =>
      id === "dmp-2" ? plans["dmp-2"] : (serverPlan({ draft: { ...base, title: "Theirs" }, draft_revision: 7 }) as ServerDmp),
    );
    await openPlan("dmp-2");
    expect(store().conflict).toBeNull();
    // Picks for a plan that isn't open are ignored.
    store().chooseConflict("dmp-1", "title", "theirs");
    expect(await store().applyConflicts("dmp-1", 7)).toBe("none");
    await openPlan("dmp-1");
    expect(conflict().items[0]).toMatchObject({ key: "title", theirs: "Theirs" });
    expect(conflict().items[0].choice).toBeUndefined();
    expect(store().draft.title).toBe("Mine");
  });
});
