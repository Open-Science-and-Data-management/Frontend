import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import {
  buildDmpList,
  draftHasContent,
  useDmpStore,
  type DmpRecord,
} from "@/store/dmpStore";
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
  currentDmpId: null,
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
    currentDmpId: null,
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
        currentDmpId: "dmp-1",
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
      listState({ draft: { title: "Brand new" }, currentDmpId: "dmp-new" }),
    );

    expect(list.map((d) => d.dmp_id)).toEqual(["dmp-1"]);
  });

  it("leaves the library alone when the draft is empty", () => {
    const list = buildDmpList(listState({ currentDmpId: "dmp-1" }));

    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("Seeded plan");
  });

  it("counts datasets and contributors for the list card", () => {
    const list = buildDmpList(
      listState({
        currentDmpId: "dmp-1",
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
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-2");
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
    useDmpStore.setState({ currentDmpId: "dmp-1", draft: { title: "Set aside" } });

    expect(await useDmpStore.getState().closeDraft()).toBe("archived");

    expect(archive).toHaveBeenCalledWith("dmp-1");
    const kept = useDmpStore.getState().dmps.find((d) => d.dmp_id === "dmp-1");
    expect(kept?.archived_at).toBeInstanceOf(Date);
    expect(useDmpStore.getState().currentDmpId).toBeNull();
    expect(useDmpStore.getState().draft).toEqual({});
  });

  it("keeps the plan open when the server refuses", async () => {
    vi.spyOn(dmpsApi, "archive").mockRejectedValue(new Error("offline"));
    useDmpStore.setState({ currentDmpId: "dmp-1", draft: { title: "Still here" } });

    expect(await useDmpStore.getState().closeDraft()).toBe("kept");
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-1");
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

    useDmpStore.getState().setField("title", "Mine");
    expect(await useDmpStore.getState().flushDraft()).toBe(true);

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
    useDmpStore.getState().addContributor();
    useDmpStore.getState().setField("description", "Typed elsewhere");

    expect(await useDmpStore.getState().flushDraft()).toBe(true);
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
    useDmpStore.getState().addContributor();
    await useDmpStore.getState().flushDraft();
    save.mockClear();

    useDmpStore.getState().setField("description", "More typing");
    await useDmpStore.getState().flushDraft();
    // One request, not a refusal followed by a retry.
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("saves the item once it's complete", async () => {
    await open();
    const save = fakeServer();
    useDmpStore.getState().addContributor();
    await useDmpStore.getState().flushDraft();

    const id = useDmpStore.getState().draft.contributor![0].contributor_id!;
    useDmpStore.getState().updateContributor(id, { name: "Somchai" });
    await useDmpStore.getState().flushDraft();

    expect(save.mock.lastCall![1].contributor?.[0].name).toBe("Somchai");
    expect(useDmpStore.getState().heldBack).toEqual([]);
    expect(useDmpStore.getState().saveState).toBe("saved");
  });

  it("still reports failures that aren't about one item", async () => {
    await open();
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValue(
      new ApiError({ status: 500, code: "internal", message: "Server error" }),
    );
    useDmpStore.getState().setField("title", "Changed");
    expect(await useDmpStore.getState().flushDraft()).toBe(false);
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
  });

  it("adds them, linked to their account, as the primary contact", () => {
    expect(useDmpStore.getState().addContributorFromProfile()).toBe(true);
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
    useDmpStore.getState().addContributorFromProfile();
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
    expect(useDmpStore.getState().addContributorFromProfile()).toBe(false);
    expect(useDmpStore.getState().draft.contributor).toHaveLength(1);
  });

  it("does nothing when nobody is signed in", () => {
    useAuthStore.setState({ user: null, userId: null });
    expect(useDmpStore.getState().addContributorFromProfile()).toBe(false);
    expect(useDmpStore.getState().draft.contributor ?? []).toHaveLength(0);
  });
});
