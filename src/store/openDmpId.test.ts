import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { useDmpStore } from "@/store/dmpStore";

/**
 * F5 remediation, phase 3: `openDmp` itself refuses an id that isn't a plan
 * id, whoever calls it (not only a plan screen's route): nothing is fetched,
 * the plan open stays open as it was, and the plan last opened is kept.
 */

const plan = (dmp_id: string, title: string): ServerDmp =>
  ({
    object: "dmp",
    dmp_id,
    project_id: "p1",
    title,
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title },
    draft_revision: 1,
    versions: [],
  }) as ServerDmp;

const deferred = <T>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
};

const store = () => useDmpStore.getState();
const get = () => vi.mocked(dmpsApi.get);

const MALFORMED = [
  "../users",
  "../dmps/dmp-b",
  "a?include=all",
  "a b",
  "",
  "-starts-with-dash",
  "x".repeat(101),
];

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id) =>
    plan(id, `Plan ${id}`),
  );
  useDmpStore.setState({
    openDmpId: null,
    lastActiveDmpId: "dmp-last",
    draft: {},
    dmps: [],
    opening: false,
    openError: null,
    saveState: "saved",
  });
});
afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null });
  vi.restoreAllMocks();
});

describe("openDmp refuses an id that isn't a plan id (F5 phase 3)", () => {
  it("control: a plan id opens", async () => {
    store().openDmp("dmp-a");
    expect(store().openDmpId).toBe("dmp-a");
    expect(store().lastActiveDmpId).toBe("dmp-a");
    expect(get()).toHaveBeenCalledWith("dmp-a");
    await vi.waitFor(() => expect(store().opening).toBe(false));
  });

  it("control: the longest plan id allowed (100 characters) opens", () => {
    const id = "a".repeat(100);
    store().openDmp(id);
    expect(store().openDmpId).toBe(id);
  });

  for (const id of MALFORMED) {
    it(`${JSON.stringify(id.length > 20 ? `${id.slice(0, 8)}…(${id.length})` : id)}: nothing fetched, nothing opened, last opened kept`, () => {
      expect(store().openDmp(id)).toBeUndefined();
      expect(get()).not.toHaveBeenCalled();
      expect(store().openDmpId).toBeNull();
      expect(store().opening).toBe(false);
      expect(store().openError).toBeNull();
      expect(store().lastActiveDmpId).toBe("dmp-last");
    });
  }

  it("with plan A open and edited: A stays open, its draft and unsaved state as they were", async () => {
    store().openDmp("dmp-a");
    await vi.waitFor(() => expect(store().opening).toBe(false));
    store().setField("dmp-a", "title", "edited");
    const before = {
      draft: store().draft,
      revision: store().draftRevision,
      saveState: store().saveState,
    };
    get().mockClear();
    store().openDmp("../dmps/dmp-b");
    expect(get()).not.toHaveBeenCalled();
    expect(store().openDmpId).toBe("dmp-a");
    expect(store().lastActiveDmpId).toBe("dmp-a");
    expect(store().draft).toBe(before.draft);
    expect(store().draftRevision).toBe(before.revision);
    expect(store().saveState).toBe(before.saveState);
  });

  it("while plan A is still opening: A's open still lands (the refused id doesn't count as a newer open)", async () => {
    const answer = deferred<ServerDmp>();
    get().mockReturnValueOnce(answer.promise);
    store().openDmp("dmp-a");
    store().openDmp("../users");
    answer.resolve(plan("dmp-a", "Plan A"));
    await vi.waitFor(() => expect(store().opening).toBe(false));
    expect(store().openDmpId).toBe("dmp-a");
    expect(store().draft.title).toBe("Plan A");
    expect(store().openError).toBeNull();
  });
});
