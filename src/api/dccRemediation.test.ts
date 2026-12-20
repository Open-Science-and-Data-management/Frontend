import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DccAnswer } from "@/config/dcc/types";
import { storageKey } from "@/store/persist";

vi.mock("@/api/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return {
    ...actual,
    http: { get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  };
});

vi.mock("@/api/aiStream", () => ({ streamAiAction: vi.fn() }));

import { ApiError, http } from "@/api/http";
import { setSessionUserId } from "@/config/current-user";
import { dccApi, resetDccModeForTests } from "./dccApi";

/**
 * Phase 9 remediation.
 * F9-1: an answer moved off the old shared key never comes back from it,
 *       even after the person clears it or it outlives the week.
 * F9-3: in server mode too, nothing is sent for nobody or in someone else's
 *       name, and a request that settles after a change of person gives
 *       nothing back.
 */

const get = vi.mocked(http.get);
const put = vi.mocked(http.put);
const del = vi.mocked(http.delete);

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse("2026-12-20T00:00:00.000Z");

const answer = (
  item_id: string,
  by: string,
  extra: Partial<DccAnswer> = {},
): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: ["a"],
  answered_by: by,
  answered_at: "2026-12-13T00:00:00.000Z",
  ...extra,
});

const missingRoute = () =>
  new ApiError({ status: 404, code: "not_found_error", message: "Cannot GET" });
const own = (user: string, dmp: string) => storageKey(`dcc/${user}/${dmp}`);
const legacy = (dmp: string) => storageKey(`dcc/${dmp}`);
const marker = (user: string, dmp: string) =>
  storageKey(`dcc-adopted/${user}/${dmp}`);
const stored = (k: string) => {
  const raw = localStorage.getItem(k);
  return raw === null ? null : (JSON.parse(raw) as unknown);
};
const ids = (list: DccAnswer[]) => list.map((a) => a.item_id).sort();
const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const localBackend = () => get.mockRejectedValue(missingRoute());
const serverBackend = () => get.mockResolvedValue({ answers: [] });

/** Makes writes (and removals) of `key` fail until the returned undo runs. */
const breakKey = (key: string, how: "throw" | "drop" = "throw") => {
  const realSet = Storage.prototype.setItem;
  const realRemove = Storage.prototype.removeItem;
  const set = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === key) {
        if (how === "throw") throw new Error("quota");
        return;
      }
      return realSet.call(this, k, v);
    });
  const remove = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(function (this: Storage, k: string) {
      if (k === key) {
        if (how === "throw") throw new Error("blocked");
        return;
      }
      return realRemove.call(this, k);
    });
  return () => {
    set.mockRestore();
    remove.mockRestore();
  };
};

beforeEach(() => {
  vi.restoreAllMocks();
  get.mockReset();
  put.mockReset();
  del.mockReset();
  localStorage.clear();
  resetDccModeForTests();
  setSessionUserId(null);
  vi.spyOn(Date, "now").mockReturnValue(T0);
});
afterEach(() => setSessionUserId(null));

describe("F9-1: what moved off the old key stays moved", () => {
  it("control: a clean move leaves no old key and no marker behind", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    localBackend();
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1", "1.2"]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
    expect(localStorage.getItem(marker("u1", "P"))).toBeNull();
  });

  it("the old key can't be cleaned, then u1 clears 1.1: 1.1 doesn't come back", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(legacy("P"));
    await dccApi.load("P");
    expect(stored(legacy("P"))).toEqual([
      answer("1.1", "u1"),
      answer("1.2", "u1"),
    ]);
    expect(stored(marker("u1", "P"))).toEqual({ v: 1, items: ["1.1", "1.2"] });
    await dccApi.clear("P", "1.1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
    fix();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
    // Once the old key no longer holds them, the marker goes too.
    expect(localStorage.getItem(legacy("P"))).toBeNull();
    expect(localStorage.getItem(marker("u1", "P"))).toBeNull();
  });

  it("the old key can't be cleaned and the answers outlive the week: not restored from the old key", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(legacy("P"));
    await dccApi.load("P");
    vi.mocked(Date.now).mockReturnValue(T0 + 8 * DAY);
    expect((await dccApi.load("P")).answers).toEqual([]);
    fix();
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });

  it("the marker can't be written: the move is undone, nothing lost, and done properly next time", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("0.9", "u1")] }),
    );
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(marker("u1", "P"));
    expect(ids((await dccApi.load("P")).answers)).toEqual(["0.9"]);
    expect(stored(own("u1", "P"))).toEqual({
      v: 1,
      at: T0,
      answers: [answer("0.9", "u1")],
    });
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
    fix();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["0.9", "1.1"]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });

  it("the marker silently not held: the move is undone the same way", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(marker("u1", "P"), "drop");
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
    fix();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
  });

  it("the new key silently not holding the answers: no marker, the old key untouched", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    breakKey(own("u1", "P"), "drop");
    await dccApi.load("P");
    expect(localStorage.getItem(marker("u1", "P"))).toBeNull();
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
  });

  it("the same item twice on the old key: one answer, the latest, and both old copies go", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([
        answer("1.1", "u1", {
          option_ids: ["old"],
          answered_at: "2026-12-10T00:00:00.000Z",
        }),
        answer("1.2", "u1"),
        answer("1.1", "u1", {
          option_ids: ["new"],
          answered_at: "2026-12-12T00:00:00.000Z",
        }),
        answer("1.1", "u1", {
          option_ids: ["older"],
          answered_at: "2026-12-01T00:00:00.000Z",
        }),
      ]),
    );
    localBackend();
    setSessionUserId("u1");
    const loaded = await dccApi.load("P");
    expect(loaded.answers.map((a) => a.item_id).sort()).toEqual(["1.1", "1.2"]);
    expect(loaded.answers.find((a) => a.item_id === "1.1")?.option_ids).toEqual(
      ["new"],
    );
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });

  it("u1's marker doesn't stop u2 taking their own answer to the same item", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([
        answer("1.1", "u1"),
        answer("1.1", "u2", { option_ids: ["b"] }),
      ]),
    );
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(legacy("P"));
    await dccApi.load("P");
    fix();
    setSessionUserId("u2");
    const loaded = await dccApi.load("P");
    expect(loaded.answers).toEqual([
      answer("1.1", "u2", { option_ids: ["b"] }),
    ]);
  });
});

describe("F9-1: the marker, more guards (added after mutation testing)", () => {
  it("the old key silently not cleaned: the marker stays, and a cleared answer doesn't come back", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    localBackend();
    setSessionUserId("u1");
    const fix = breakKey(legacy("P"), "drop");
    await dccApi.load("P");
    expect(stored(marker("u1", "P"))).toEqual({ v: 1, items: ["1.1", "1.2"] });
    await dccApi.clear("P", "1.1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
    fix();
  });

  it("u1's move takes only u1's copy of an item off the old key, not u2's", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([
        answer("1.1", "u1"),
        answer("1.1", "u2", { option_ids: ["b"] }),
      ]),
    );
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    expect(stored(legacy("P"))).toEqual([
      answer("1.1", "u2", { option_ids: ["b"] }),
    ]);
  });

  it("a marker of an unknown version isn't trusted: this person's old answers still move", async () => {
    localStorage.setItem(
      marker("u1", "P"),
      JSON.stringify({ v: 2, items: ["1.1"] }),
    );
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });
});

/**
 * The marker can't be written and putting this person's key back fails
 * too: their key keeps the moved answers, and with them the record of what
 * moved (written in the same step), so the old key's copy never counts again.
 */
const markerAndRollbackFail = () => {
  const realSet = Storage.prototype.setItem;
  const realRemove = Storage.prototype.removeItem;
  let ownWrites = 0;
  const state = { rollback: true, marker: true };
  const set = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(function (this: Storage, k: string, v: string) {
      if (state.marker && k === marker("u1", "P")) throw new Error("quota");
      if (state.rollback && k === own("u1", "P") && ownWrites++ > 0)
        throw new Error("quota");
      return realSet.call(this, k, v);
    });
  const remove = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(function (this: Storage, k: string) {
      if (state.marker && k === marker("u1", "P")) throw new Error("blocked");
      if (state.rollback && k === own("u1", "P")) throw new Error("blocked");
      return realRemove.call(this, k);
    });
  return {
    /** This person's key works again; the marker still can't be written. */
    ownWorks: () => (state.rollback = false),
    restore: () => {
      set.mockRestore();
      remove.mockRestore();
    },
  };
};

describe("F9-1: marker write and putting back both fail", () => {
  const legacyBoth = () =>
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );

  it("control: nothing lost and nothing doubled; the old key is left alone", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1", "1.2"]);
    expect(stored(legacy("P"))).toEqual([
      answer("1.1", "u1"),
      answer("1.2", "u1"),
    ]);
    broken.restore();
  });

  it("u1 clears 1.1 before the move is finished: 1.1 doesn't come back", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.ownWorks();
    await dccApi.clear("P", "1.1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
    broken.restore();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
  });

  it("u1 clears both, and the old key still can't be cleaned: neither comes back", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.ownWorks();
    const stuck = breakKey(legacy("P"));
    await dccApi.clear("P", "1.1");
    await dccApi.clear("P", "1.2");
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(stored(legacy("P"))).toEqual([
      answer("1.1", "u1"),
      answer("1.2", "u1"),
    ]);
    stuck();
    broken.restore();
    expect((await dccApi.load("P")).answers).toEqual([]);
  });

  it("the answers outlive the week before the old key could be cleaned: not restored from it", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.ownWorks();
    const stuck = breakKey(legacy("P"));
    vi.mocked(Date.now).mockReturnValue(T0 + 8 * DAY);
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect((await dccApi.load("P")).answers).toEqual([]);
    stuck();
    broken.restore();
    expect((await dccApi.load("P")).answers).toEqual([]);
  });

  it("once the old key is cleaned, the record of what moved goes with it", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.restore();
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1", "1.2"]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
    expect(stored(own("u1", "P"))).toEqual({
      v: 1,
      at: T0,
      answers: [answer("1.1", "u1"), answer("1.2", "u1")],
    });
  });
});

describe("F9-1: the record of what moved, more guards (added after mutation testing)", () => {
  const legacyBoth = () =>
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );

  it("past the week, the answers themselves leave the device; only the record stays", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.ownWorks();
    breakKey(legacy("P"));
    vi.mocked(Date.now).mockReturnValue(T0 + 8 * DAY);
    await dccApi.load("P");
    expect(stored(own("u1", "P"))).toEqual({
      v: 1,
      at: T0,
      answers: [],
      adopted: ["1.1", "1.2"],
    });
  });

  it("dropping the record once the old key is clean doesn't restart the week", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.restore();
    vi.mocked(Date.now).mockReturnValue(T0 + 3 * DAY);
    await dccApi.load("P");
    expect(stored(own("u1", "P"))).toMatchObject({ at: T0 });
    expect(stored(own("u1", "P"))).not.toHaveProperty("adopted");
  });

  it("with no answers left, dropping the record leaves nothing behind", async () => {
    legacyBoth();
    localBackend();
    setSessionUserId("u1");
    const broken = markerAndRollbackFail();
    await dccApi.load("P");
    broken.ownWorks();
    const stuck = breakKey(legacy("P"));
    await dccApi.clear("P", "1.1");
    await dccApi.clear("P", "1.2");
    stuck();
    broken.restore();
    await dccApi.load("P");
    expect(localStorage.getItem(legacy("P"))).toBeNull();
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
  });
});

describe("F9-3: server mode keeps to the person signed in", () => {
  const onServer = async (user: string | null) => {
    serverBackend();
    setSessionUserId(user);
    await dccApi.load("P");
  };

  it("control: u1's own answer is sent and cleared", async () => {
    await onServer("u1");
    put.mockResolvedValueOnce(answer("1.1", "u1", { option_ids: ["srv"] }));
    del.mockResolvedValueOnce(undefined);
    expect(await dccApi.save("P", answer("1.1", "u1"))).toEqual(
      answer("1.1", "u1", { option_ids: ["srv"] }),
    );
    await dccApi.clear("P", "1.1");
    expect(put).toHaveBeenCalledWith("/dmps/P/dcc/1.1", answer("1.1", "u1"));
    expect(del).toHaveBeenCalledWith("/dmps/P/dcc/1.1");
  });

  it("nobody signed in: nothing is sent", async () => {
    await onServer("u1");
    setSessionUserId(null);
    await expect(dccApi.save("P", answer("1.1", "u1"))).rejects.toThrow();
    await expect(dccApi.clear("P", "1.1")).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it("an answer in someone else's name: nothing is sent", async () => {
    await onServer("u1");
    await expect(dccApi.save("P", answer("1.1", "u2"))).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
  });

  it("a save settling after u2 signed in gives nothing back", async () => {
    await onServer("u1");
    const sent = deferred<DccAnswer>();
    put.mockReturnValueOnce(sent.promise as never);
    const saving = dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId("u2");
    sent.resolve(answer("1.1", "u1"));
    await expect(saving).rejects.toThrow(/someone else signed in/i);
  });

  it("a save failing after u2 signed in reports the change of person, not u1's error", async () => {
    await onServer("u1");
    const sent = deferred<DccAnswer>();
    put.mockReturnValueOnce(sent.promise as never);
    const saving = dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId("u2");
    sent.reject(new Error("offline"));
    await expect(saving).rejects.toThrow(/someone else signed in/i);
  });

  it("control: a save failing for the same person reports its own error", async () => {
    await onServer("u1");
    put.mockRejectedValueOnce(new Error("offline"));
    await expect(dccApi.save("P", answer("1.1", "u1"))).rejects.toThrow(
      "offline",
    );
  });

  it("a clear settling after u2 signed in gives nothing back", async () => {
    await onServer("u1");
    const sent = deferred<void>();
    del.mockReturnValueOnce(sent.promise as never);
    const clearing = dccApi.clear("P", "1.1");
    setSessionUserId("u2");
    sent.resolve();
    await expect(clearing).rejects.toThrow(/someone else signed in/i);
  });

  it("a clear failing after u2 signed in reports the change of person", async () => {
    await onServer("u1");
    const sent = deferred<void>();
    del.mockReturnValueOnce(sent.promise as never);
    const clearing = dccApi.clear("P", "1.1");
    setSessionUserId("u2");
    sent.reject(new Error("offline"));
    await expect(clearing).rejects.toThrow(/someone else signed in/i);
  });
});
