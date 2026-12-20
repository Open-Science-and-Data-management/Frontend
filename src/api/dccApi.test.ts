import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DccAnswer } from "@/config/dcc/types";
import { storageKey } from "@/store/persist";

vi.mock("@/api/http", async () => {
  const actual = await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return {
    ...actual,
    http: { get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  };
});

vi.mock("@/api/aiStream", () => ({ streamAiAction: vi.fn() }));

import { ApiError, http } from "@/api/http";
import { streamAiAction } from "@/api/aiStream";
import { dccApi, resetDccModeForTests } from "./dccApi";
import { setSessionUserId } from "@/config/current-user";

const get = vi.mocked(http.get);
const put = vi.mocked(http.put);
const del = vi.mocked(http.delete);

const answer = (item_id: string, option = "a"): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: [option],
  answered_by: "user-1",
  answered_at: "2026-12-13T00:00:00Z",
});

const apiError = (code: string, status = 404) =>
  new ApiError({ status, code, message: code });

const record = (answers: DccAnswer[]) => ({
  object: "dcc_record",
  checklist_version: "dcc-v4",
  answers,
});

const key = (id: string) => storageKey("dcc/" + id);

beforeEach(() => {
  vi.restoreAllMocks();
  get.mockReset();
  put.mockReset();
  del.mockReset();
  localStorage.clear();
  resetDccModeForTests();
  // Answers on the device are kept per person (Phase 9): the fixtures'.
  setSessionUserId("user-1");
});

describe("dccApi", () => {
  it("uses the server when GET succeeds", async () => {
    get.mockResolvedValue(record([answer("1.1")]));
    const rec = await dccApi.load("p1");
    expect(rec.mode).toBe("server");
    expect(rec.answers).toHaveLength(1);
    expect(rec.suggestions).toEqual([]);
    expect(get).toHaveBeenCalledWith("/dmps/p1/dcc");
  });

  it("falls back to local on 404 not_found_error and remembers it", async () => {
    get.mockRejectedValue(apiError("not_found_error"));
    expect((await dccApi.load("p1")).mode).toBe("local");
    expect((await dccApi.load("p2")).mode).toBe("local");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("throws on 404 dmp_not_found and on 403 without changing mode", async () => {
    get.mockRejectedValueOnce(apiError("dmp_not_found"));
    await expect(dccApi.load("p1")).rejects.toMatchObject({ code: "dmp_not_found" });
    get.mockRejectedValueOnce(apiError("forbidden", 403));
    await expect(dccApi.load("p1")).rejects.toMatchObject({ status: 403 });
    get.mockResolvedValueOnce(record([]));
    expect((await dccApi.load("p1")).mode).toBe("server");
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("local mode round-trips save/load/clear under storageKey", async () => {
    get.mockRejectedValue(apiError("not_found_error"));
    await dccApi.load("p1");
    const a = answer("1.1");
    expect(await dccApi.save("p1", a)).toEqual(a);
    expect(
      JSON.parse(localStorage.getItem(storageKey("dcc/user-1/p1"))!),
    ).toEqual({ v: 1, at: expect.any(Number), answers: [a] });
    expect((await dccApi.load("p1")).answers).toEqual([a]);
    await dccApi.save("p1", answer("1.1", "b"));
    expect((await dccApi.load("p1")).answers).toHaveLength(1);
    await dccApi.clear("p1", "1.1");
    expect((await dccApi.load("p1")).answers).toEqual([]);
    expect(put).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it("keeps plans apart", async () => {
    get.mockRejectedValue(apiError("not_found_error"));
    await dccApi.load("A");
    await dccApi.save("A", answer("1.1"));
    expect((await dccApi.load("B")).answers).toEqual([]);
  });

  it("falls back to memory when localStorage throws", async () => {
    get.mockRejectedValue(apiError("not_found_error"));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const first = await dccApi.load("p1");
    expect(first.mode).toBe("memory");
    const a = answer("1.1");
    await dccApi.save("p1", a);
    const rec = await dccApi.load("p1");
    expect(rec.mode).toBe("memory");
    expect(rec.answers).toEqual([a]);
    await dccApi.clear("p1", "1.1");
    expect((await dccApi.load("p1")).answers).toEqual([]);
  });

  it("migrates local answers to the server once", async () => {
    localStorage.setItem(key("p1"), JSON.stringify([answer("1.1"), answer("1.2")]));
    get.mockResolvedValue(record([]));
    put.mockImplementation(async (_p, body) => body as DccAnswer);
    const [r1, r2] = await Promise.all([dccApi.load("p1"), dccApi.load("p1")]);
    expect(put).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenCalledWith(
      "/dmps/p1/dcc/1.1",
      expect.objectContaining({ item_id: "1.1" }),
    );
    expect(localStorage.getItem(key("p1"))).toBeNull();
    expect(r1.answers.map((x) => x.item_id).sort()).toEqual(["1.1", "1.2"]);
    expect(r2.answers).toHaveLength(2);
    put.mockClear();
    await dccApi.load("p1");
    expect(put).not.toHaveBeenCalled();
  });

  it("gives an overlapping load the migrated answers", async () => {
    localStorage.setItem(key("p1"), JSON.stringify([answer("1.1"), answer("1.2")]));
    const deferred = <T,>() => {
      let resolve!: (v: T) => void;
      const promise = new Promise<T>((r) => (resolve = r));
      return { promise, resolve };
    };
    const gA = deferred<ReturnType<typeof record>>();
    const gB = deferred<ReturnType<typeof record>>();
    get.mockImplementationOnce(() => gA.promise as never);
    get.mockImplementationOnce(() => gB.promise as never);
    put.mockImplementation(async (_p, body) => body as DccAnswer);

    const a = dccApi.load("p1");
    const b = dccApi.load("p1");
    gA.resolve(record([]));
    const ra = await a;
    expect(localStorage.getItem(key("p1"))).toBeNull();
    gB.resolve(record([]));
    const rb = await b;

    expect(ra.answers.map((x) => x.item_id).sort()).toEqual(["1.1", "1.2"]);
    expect(rb.answers.map((x) => x.item_id).sort()).toEqual(["1.1", "1.2"]);
    expect(put).toHaveBeenCalledTimes(2);
  });

  it("does not overwrite an answer the server already has", async () => {
    localStorage.setItem(
      key("p1"),
      JSON.stringify([answer("1.1", "local"), answer("1.2")]),
    );
    get.mockResolvedValue(record([answer("1.1", "server")]));
    put.mockImplementation(async (_p, body) => body as DccAnswer);
    const rec = await dccApi.load("p1");
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith("/dmps/p1/dcc/1.2", expect.anything());
    expect(rec.answers.find((x) => x.item_id === "1.1")!.option_ids).toEqual([
      "server",
    ]);
  });

  it("server mode save and clear call the endpoints", async () => {
    get.mockResolvedValue(record([]));
    put.mockResolvedValue(answer("1.1"));
    del.mockResolvedValue(undefined);
    await dccApi.load("p1");
    await dccApi.save("p1", answer("1.1"));
    await dccApi.clear("p1", "1.1");
    expect(put).toHaveBeenCalledWith("/dmps/p1/dcc/1.1", expect.anything());
    expect(del).toHaveBeenCalledWith("/dmps/p1/dcc/1.1");
  });
});

describe("dccApi.currentMode", () => {
  it("is null before a load and follows the session mode, including a switch to memory", async () => {
    expect(dccApi.currentMode()).toBeNull();
    get.mockRejectedValue(apiError("not_found_error"));
    await dccApi.load("p1");
    expect(dccApi.currentMode()).toBe("local");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    await dccApi.save("p1", answer("1.1"));
    expect(dccApi.currentMode()).toBe("memory");
  });
});

describe("dccApi.suggest", () => {
  const stream = vi.mocked(streamAiAction);
  const result = (proposals: unknown[]) =>
    ({ text: "", proposals, usage: {} }) as never;

  beforeEach(async () => {
    stream.mockReset();
    get.mockResolvedValue(record([]));
    await dccApi.load("p1");
  });

  it("posts to the dcc-options route and returns the suggestions", async () => {
    stream.mockResolvedValue(
      result([{ suggestions: [{ item_id: "7.1", quote: "q" }] }]),
    );
    const ctl = new AbortController();
    expect(await dccApi.suggest("p 1", ctl.signal)).toEqual([
      { item_id: "7.1", quote: "q" },
    ]);
    expect(stream).toHaveBeenCalledWith("/dmps/p%201/ai/dcc-options", {}, { signal: ctl.signal });
  });

  it("keeps only entries with a string item_id", async () => {
    stream.mockResolvedValue(
      result([{ suggestions: [{ item_id: "7.1" }, { item_id: 3 }, null, {}] }]),
    );
    expect(await dccApi.suggest("p1")).toEqual([{ item_id: "7.1" }]);
  });

  it.each([[[]], [[null]], [["x"]], [[{ suggestions: "no" }]], [[{}]]])(
    "returns [] for a malformed payload %j",
    async (proposals) => {
      stream.mockResolvedValue(result(proposals));
      expect(await dccApi.suggest("p1")).toEqual([]);
    },
  );

  it("returns [] without calling the backend outside server mode", async () => {
    resetDccModeForTests();
    get.mockRejectedValue(apiError("not_found_error"));
    await dccApi.load("p1");
    expect(await dccApi.suggest("p1")).toEqual([]);
    expect(stream).not.toHaveBeenCalled();
  });
});
