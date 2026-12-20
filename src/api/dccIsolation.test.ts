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
 * Phase 9: DCC answers kept on the device belong to the person who gave
 * them. Three layers: what's stored (per person, for a week), what's held
 * in memory, and work still running when someone else signs in.
 */

const get = vi.mocked(http.get);
const put = vi.mocked(http.put);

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
/** The local mode the deployed backend gives: it has no /dcc route. */
const localBackend = () => get.mockRejectedValue(missingRoute());
const serverBackend = (answers: DccAnswer[] = []) =>
  get.mockResolvedValue({ answers });

beforeEach(() => {
  vi.restoreAllMocks();
  get.mockReset();
  put.mockReset();
  localStorage.clear();
  resetDccModeForTests();
  setSessionUserId(null);
  vi.spyOn(Date, "now").mockReturnValue(T0);
});
afterEach(() => setSessionUserId(null));

describe("stored per person (9.1)", () => {
  it("control: saved for u1, kept under u1's own key as { v: 1, at, answers }, and read back", async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    const a = answer("1.1", "u1", { other_text: "consent forms" });
    await dccApi.save("P", a);
    expect(stored(own("u1", "P"))).toEqual({ v: 1, at: T0, answers: [a] });
    expect(localStorage.getItem(legacy("P"))).toBeNull();
    expect((await dccApi.load("P")).answers).toEqual([a]);
  });

  it("u1 saves, signs out, u2 signs in: u2 doesn't get u1's answers", async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId(null);
    setSessionUserId("u2");
    expect((await dccApi.load("P")).answers).toEqual([]);
  });

  it("u2 saving the same plan doesn't touch u1's answers", async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId("u2");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u2", { option_ids: ["b"] }));
    await dccApi.clear("P", "1.1");
    expect(stored(own("u1", "P"))).toMatchObject({
      answers: [answer("1.1", "u1")],
    });
  });

  it("u1 → u2 → u1: u1 gets their answers back", async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId(null);
    setSessionUserId("u2");
    await dccApi.load("P");
    setSessionUserId(null);
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
  });

  it("an answer in someone else's name isn't saved under this person's key", async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    await expect(dccApi.save("P", answer("1.1", "u2"))).rejects.toThrow();
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
  });

  it("nobody signed in: nothing is read or kept", async () => {
    localBackend();
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("1.1", "u1")] }),
    );
    expect((await dccApi.load("P")).answers).toEqual([]);
    await expect(dccApi.save("P", answer("1.2", ""))).rejects.toThrow();
    expect(
      Object.keys(localStorage).filter((k) => k.includes("/dcc/")),
    ).toEqual([own("u1", "P")]);
  });
});

describe("kept for a week (9.1 TTL)", () => {
  const savedAtT0 = async () => {
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u1"));
  };

  it("control: just inside the week, restored", async () => {
    await savedAtT0();
    vi.mocked(Date.now).mockReturnValue(T0 + 7 * DAY - 1);
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
  });

  it("a week after the last save: not restored, and the stale copy is removed", async () => {
    await savedAtT0();
    vi.mocked(Date.now).mockReturnValue(T0 + 7 * DAY);
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
  });

  it("a save restarts the week", async () => {
    await savedAtT0();
    vi.mocked(Date.now).mockReturnValue(T0 + 6 * DAY);
    await dccApi.save("P", answer("1.2", "u1"));
    vi.mocked(Date.now).mockReturnValue(T0 + 10 * DAY);
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1", "1.2"]);
  });
});

describe("the old shared key (9.2 legacy migration)", () => {
  it("u1's entries move to u1's own key when u1 loads, and the old key goes", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    localBackend();
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1", "1.2"]);
    expect(stored(own("u1", "P"))).toMatchObject({
      v: 1,
      answers: [answer("1.1", "u1"), answer("1.2", "u1")],
    });
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });

  it("u1's entries aren't taken by u2: u2 sees none, and they stay for u1", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u2");
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(own("u2", "P"))).toBeNull();
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
  });

  it("a shared old key: each person takes only their own, and the rest stays", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u2")]),
    );
    localBackend();
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
    expect(stored(legacy("P"))).toEqual([answer("1.2", "u2")]);
    setSessionUserId("u2");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });

  it("an entry with no answered_by isn't taken as this person's", async () => {
    const { answered_by: _none, ...anonymous } = answer("1.1", "u1");
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([anonymous, { ...answer("1.2", "u1"), answered_by: "" }]),
    );
    localBackend();
    setSessionUserId("u1");
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
  });

  it("malformed entries aren't taken; a valid one beside them is", async () => {
    const bad = [
      { foo: 1 },
      { ...answer("", "u1") },
      { ...answer("x1", "u1"), item_id: 7 },
      { ...answer("x2", "u1"), status: "maybe" },
      { ...answer("x3", "u1"), option_ids: "a" },
      { ...answer("x4", "u1"), option_ids: [1] },
      { ...answer("x5", "u1"), answered_at: "yesterday" },
      { ...answer("x8", "u1"), answered_at: "2026-12-13" },
      { ...answer("x6", "u1"), other_text: 5 },
      { ...answer("x7", "u1"), dataset_ids: "d1" },
      null,
      "1.1",
    ];
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([...bad, answer("ok", "u1")]),
    );
    localBackend();
    setSessionUserId("u1");
    const loaded = await dccApi.load("P");
    expect(ids(loaded.answers)).toEqual(["ok"]);
    expect(stored(own("u1", "P"))).toMatchObject({
      answers: [answer("ok", "u1")],
    });
  });

  it("this person's newer answer under the new key wins over the old key's", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({
        v: 1,
        at: T0,
        answers: [answer("1.1", "u1", { option_ids: ["new"] })],
      }),
    );
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([
        answer("1.1", "u1", { option_ids: ["old"] }),
        answer("1.2", "u1"),
      ]),
    );
    localBackend();
    setSessionUserId("u1");
    const loaded = await dccApi.load("P");
    expect(loaded.answers.find((a) => a.item_id === "1.1")?.option_ids).toEqual(
      ["new"],
    );
    expect(ids(loaded.answers)).toEqual(["1.1", "1.2"]);
  });

  it("the new key can't be written: the old key is left as it was", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    await dccApi.load("P"); // settles the mode first
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    localStorage.removeItem(own("u1", "P"));
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      k: string,
      v: string,
    ) {
      if (k === own("u1", "P")) throw new Error("quota");
      return real.call(this, k, v);
    });
    await dccApi.load("P");
    expect(stored(legacy("P"))).toEqual([
      answer("1.1", "u1"),
      answer("1.2", "u1"),
    ]);
  });

  it("server mode: u1's old entries go up only for u1, as u1", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u2")]),
    );
    serverBackend();
    put.mockImplementation(async (_p, body) => body as DccAnswer);
    setSessionUserId("u1");
    const loaded = await dccApi.load("P");
    expect(put.mock.calls.map(([p]) => p)).toEqual(["/dmps/P/dcc/1.1"]);
    expect(ids(loaded.answers)).toEqual(["1.1"]);
    expect(stored(legacy("P"))).toEqual([answer("1.2", "u2")]);
  });

  it("server mode: u2 loading first sends nothing of u1's", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    serverBackend();
    setSessionUserId("u2");
    await dccApi.load("P");
    expect(put).not.toHaveBeenCalled();
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
  });

  it("server mode: an answer that fails to go up stays on the device for next time", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([answer("1.1", "u1"), answer("1.2", "u1")]),
    );
    serverBackend();
    put.mockImplementation(async (p, body) => {
      if (String(p).endsWith("1.2")) throw new Error("offline");
      return body as DccAnswer;
    });
    setSessionUserId("u1");
    const loaded = await dccApi.load("P");
    expect(ids(loaded.answers)).toEqual(["1.1"]);
    expect(stored(own("u1", "P"))).toMatchObject({
      answers: [answer("1.2", "u1")],
    });
    expect(localStorage.getItem(legacy("P"))).toBeNull();
  });
});

describe("the old shared key, more guards (9.2)", () => {
  it("the new key silently not holding what was written: the old key is left as it was", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    localBackend();
    setSessionUserId("u1");
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      k: string,
      v: string,
    ) {
      if (k === own("u1", "P")) return; // dropped without an error
      return real.call(this, k, v);
    });
    await dccApi.load("P");
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
  });

  it("an answered_at shaped like a timestamp but not a real date isn't taken", async () => {
    localStorage.setItem(
      legacy("P"),
      JSON.stringify([
        answer("1.1", "u1", { answered_at: "2026-13-45T99:00:00Z" }),
        answer("1.2", "u1"),
      ]),
    );
    localBackend();
    setSessionUserId("u1");
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
  });
});

describe("memory mode, after a change of person (9.3)", () => {
  it("u1 → u2 → u1: what u1 had in memory went with the change (memory mode keeps nothing past it)", async () => {
    localBackend();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    setSessionUserId("u1");
    await dccApi.load("P");
    await dccApi.save("P", answer("1.1", "u1"));
    setSessionUserId("u2");
    setSessionUserId("u1");
    expect((await dccApi.load("P")).answers).toEqual([]);
  });
});

describe("unreadable storage (9.4)", () => {
  it("broken JSON under either key: no crash, nothing restored, old key left alone", async () => {
    localStorage.setItem(own("u1", "P"), "{not json");
    localStorage.setItem(legacy("P"), "[also not json");
    localBackend();
    setSessionUserId("u1");
    expect((await dccApi.load("P")).answers).toEqual([]);
    expect(localStorage.getItem(legacy("P"))).toBe("[also not json");
  });

  it("an unknown version or shape under the new key isn't read", async () => {
    localBackend();
    setSessionUserId("u1");
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 2, at: T0, answers: [answer("1.1", "u1")] }),
    );
    expect((await dccApi.load("P")).answers).toEqual([]);
    localStorage.setItem(own("u1", "P"), JSON.stringify([answer("1.1", "u1")]));
    expect((await dccApi.load("P")).answers).toEqual([]);
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, answers: [answer("1.1", "u1")] }),
    );
    expect((await dccApi.load("P")).answers).toEqual([]);
  });

  it("a malformed or someone else's entry under the new key is left out", async () => {
    localBackend();
    setSessionUserId("u1");
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({
        v: 1,
        at: T0,
        answers: [{ foo: 1 }, answer("1.1", "u2"), answer("1.2", "u1")],
      }),
    );
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.2"]);
  });
});

describe("memory mode (9.3)", () => {
  it("u1 → u2 in memory mode: u2 doesn't get u1's answers", async () => {
    localBackend();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    setSessionUserId("u1");
    expect((await dccApi.load("P")).mode).toBe("memory");
    await dccApi.save("P", answer("1.1", "u1"));
    expect(ids((await dccApi.load("P")).answers)).toEqual(["1.1"]);
    setSessionUserId(null);
    setSessionUserId("u2");
    expect((await dccApi.load("P")).answers).toEqual([]);
  });
});

describe("work still running when someone else signs in (9.3)", () => {
  it("local mode: u1's load settling after u2 signed in hands out nothing and moves nothing", async () => {
    localStorage.setItem(legacy("P"), JSON.stringify([answer("1.1", "u1")]));
    const first = deferred<never>();
    get.mockReturnValueOnce(first.promise as never);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    setSessionUserId("u2");
    first.reject(missingRoute());
    await expect(u1Load).rejects.toThrow();
    expect(stored(legacy("P"))).toEqual([answer("1.1", "u1")]);
    expect(localStorage.getItem(own("u1", "P"))).toBeNull();
  });

  it("u2 with answers of their own while u1's migration is out: u2's go up, u1's result isn't u2's", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("1.1", "u1")] }),
    );
    localStorage.setItem(
      own("u2", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("2.1", "u2")] }),
    );
    serverBackend();
    const firstPut = deferred<DccAnswer>();
    put
      .mockReturnValueOnce(firstPut.promise as never)
      .mockImplementation(async (_p, b) => b as DccAnswer);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    u1Load.catch(() => undefined);
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    setSessionUserId("u2");
    const u2 = await dccApi.load("P");
    expect(ids(u2.answers)).toEqual(["2.1"]);
    expect(put.mock.calls.map(([p]) => p)).toEqual([
      "/dmps/P/dcc/1.1",
      "/dmps/P/dcc/2.1",
    ]);
    firstPut.resolve(answer("1.1", "u1"));
  });

  it("u1's load still out: u2's load asks for itself and gets its own answer", async () => {
    const first = deferred<{ answers: DccAnswer[] }>();
    const second = deferred<{ answers: DccAnswer[] }>();
    get
      .mockReturnValueOnce(first.promise as never)
      .mockReturnValueOnce(second.promise as never);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    u1Load.catch(() => undefined);
    setSessionUserId("u2");
    const u2Load = dccApi.load("P");
    expect(get).toHaveBeenCalledTimes(2);
    first.resolve({ answers: [answer("1.1", "u1")] });
    second.resolve({ answers: [] });
    expect((await u2Load).answers).toEqual([]);
  });

  it("u1's load answered after u2 signed in: no answer for anyone, and no migration", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("1.1", "u1")] }),
    );
    const first = deferred<{ answers: DccAnswer[] }>();
    get.mockReturnValueOnce(first.promise as never);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    setSessionUserId("u2");
    first.resolve({ answers: [] });
    await expect(u1Load).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
    expect(stored(own("u1", "P"))).toMatchObject({
      answers: [answer("1.1", "u1")],
    });
  });

  it("u1's migration still running when u2 signs in: nothing more goes up, nothing is changed on the device", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({
        v: 1,
        at: T0,
        answers: [answer("1.1", "u1"), answer("1.2", "u1")],
      }),
    );
    serverBackend();
    const firstPut = deferred<DccAnswer>();
    put
      .mockReturnValueOnce(firstPut.promise as never)
      .mockImplementation(async (_p, b) => b as DccAnswer);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    setSessionUserId("u2");
    const before = localStorage.getItem(own("u1", "P"));
    firstPut.resolve(answer("1.1", "u1"));
    await expect(u1Load).rejects.toThrow();
    expect(put).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(own("u1", "P"))).toBe(before);
    expect(localStorage.getItem(own("u2", "P"))).toBeNull();
  });

  it("u1's migration failing after u2 signed in: nothing written, nothing more sent", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({
        v: 1,
        at: T0,
        answers: [answer("1.1", "u1"), answer("1.2", "u1")],
      }),
    );
    serverBackend();
    const firstPut = deferred<DccAnswer>();
    put
      .mockReturnValueOnce(firstPut.promise as never)
      .mockImplementation(async (_p, b) => b as DccAnswer);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    setSessionUserId("u2");
    const before = localStorage.getItem(own("u1", "P"));
    firstPut.reject(new Error("offline"));
    await expect(u1Load).rejects.toThrow();
    expect(put).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(own("u1", "P"))).toBe(before);
  });

  it("u2 loading while u1's migration is still out runs its own, for u2 only", async () => {
    localStorage.setItem(
      own("u1", "P"),
      JSON.stringify({ v: 1, at: T0, answers: [answer("1.1", "u1")] }),
    );
    serverBackend();
    const firstPut = deferred<DccAnswer>();
    put.mockReturnValueOnce(firstPut.promise as never);
    setSessionUserId("u1");
    const u1Load = dccApi.load("P");
    u1Load.catch(() => undefined);
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    setSessionUserId("u2");
    const u2 = await dccApi.load("P");
    expect(u2.answers).toEqual([]);
    expect(put).toHaveBeenCalledTimes(1);
    firstPut.resolve(answer("1.1", "u1"));
  });
});
