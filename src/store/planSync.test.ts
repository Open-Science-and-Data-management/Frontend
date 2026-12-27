import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { RequestError } from "@/api/backend/http";
import { planApi, projectApi, type RemotePlan } from "@/api/backend/resources";
import { useDmpStore } from "@/store/dmpStore";
import {
  forgetLocalWork,
  installPlanSync,
  loadWork,
  resolveConflict,
  usePlanSync,
} from "@/store/planSync";
import type { User } from "@/types/user";

const user: User = {
  user_id: "u1",
  name: "Aran",
  surname: "S",
  email: "a@example.edu",
  role: "researcher",
  ai_token_limit: 0,
  ai_token_used: 0,
};

const plan = (over: Partial<RemotePlan> = {}): RemotePlan => ({
  dmp_id: "p1",
  project_id: null,
  status: "draft",
  plan_mode: null,
  active_version: null,
  created_at: new Date(),
  updated_at: new Date(),
  archived_at: null,
  draft: { title: "On the server" },
  draft_revision: 3,
  ...over,
});

const serve = (stored: RemotePlan) => {
  vi.spyOn(projectApi, "list").mockResolvedValue([]);
  vi.spyOn(planApi, "list").mockImplementation(async (archived) => ({
    data: archived ? [] : [stored],
    has_more: false,
  }));
  vi.spyOn(planApi, "get").mockResolvedValue(stored);
};

const edit = (title: string) => useDmpStore.getState().setField("title", title);
const saveOf = (id: string) => usePlanSync.getState().saves[id];

describe("plans are kept on the server", () => {
  beforeAll(() => void installPlanSync());
  beforeEach(async () => {
    vi.useFakeTimers();
    forgetLocalWork();
    serve(plan());
    await loadWork(user);
    useDmpStore.getState().openDmp("p1");
  });
  afterEach(() => vi.useRealTimers());

  it("saves a burst of edits once, against the revision it read", async () => {
    const save = vi
      .spyOn(planApi, "saveDraft")
      .mockResolvedValue({ draft_revision: 4 });
    edit("A");
    edit("AB");
    await vi.advanceTimersByTimeAsync(1000);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0].slice(0, 2)).toEqual(["p1", 3]);
    expect(save.mock.calls[0][2].title).toBe("AB");
    expect(saveOf("p1")).toEqual({ kind: "saved" });
  });

  it("keeps trying while the server is away", async () => {
    const save = vi
      .spyOn(planApi, "saveDraft")
      .mockRejectedValueOnce(new RequestError(0, "network", "away"))
      .mockResolvedValue({ draft_revision: 4 });
    edit("Written offline");
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveOf("p1")).toEqual({ kind: "offline" });

    await vi.advanceTimersByTimeAsync(6000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(saveOf("p1")).toEqual({ kind: "saved" });
  });

  it("keeps unsaved edits when the work is loaded again", async () => {
    vi.spyOn(planApi, "saveDraft").mockRejectedValue(
      new RequestError(0, "network", "away"),
    );
    edit("Not saved yet");
    await vi.advanceTimersByTimeAsync(1000);
    await loadWork(user);
    expect(useDmpStore.getState().draft.title).toBe("Not saved yet");
  });

  it("names a value the server refuses, and saves once it's fixed", async () => {
    vi.spyOn(planApi, "saveDraft")
      .mockRejectedValueOnce(
        new RequestError(
          400,
          "field_invalid",
          "Bad email",
          "/draft/contributor/0/email",
        ),
      )
      .mockResolvedValue({ draft_revision: 4 });
    edit("X");
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveOf("p1")).toEqual({
      kind: "refused",
      message: "Contributor 1 email: Bad email",
    });

    edit("Y");
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveOf("p1")).toEqual({ kind: "saved" });
  });

  it("asks before replacing a plan changed elsewhere", async () => {
    const save = vi.spyOn(planApi, "saveDraft").mockRejectedValue(
      new RequestError(409, "draft_conflict", "changed", undefined, {
        draft: { title: "Theirs" },
        draft_revision: 9,
      }),
    );
    edit("Mine");
    await vi.advanceTimersByTimeAsync(1000);
    edit("Mine, still typing");
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(saveOf("p1")).toEqual({ kind: "conflict" });

    resolveConflict("p1", "theirs");
    expect(useDmpStore.getState().draft.title).toBe("Theirs");
    expect(usePlanSync.getState().plans.p1.revision).toBe(9);
  });

  it("makes a plan begun by hand once, and takes the server's id", async () => {
    const create = vi
      .spyOn(planApi, "create")
      .mockResolvedValue(plan({ dmp_id: "p2", draft: {}, draft_revision: 0 }));
    const save = vi
      .spyOn(planApi, "saveDraft")
      .mockResolvedValue({ draft_revision: 1 });
    useDmpStore.getState().startManual();
    edit("By hand");
    await vi.advanceTimersByTimeAsync(3000);

    expect(create).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(useDmpStore.getState().currentDmpId).toBe("p2");
  });

  it("doesn't show one person's plans to the next", async () => {
    edit("Private");
    serve(plan({ dmp_id: "p9", draft: { title: "Somebody else's" } }));
    await loadWork({ ...user, user_id: "u2" });
    expect(useDmpStore.getState().dmps.map((d) => d.dmp_id)).toEqual(["p9"]);
    expect(useDmpStore.getState().draft).toEqual({});
  });
});
