import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return {
    ...actual,
    http: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
  };
});

import { http } from "@/api/http";
import { dmpsApi } from "@/api/dmpsApi";

/**
 * F5 Step 0, invariant 8, second line of defence: a plan id is one path
 * segment. Whatever reaches the API layer (a route id, a stored one), it
 * can't step out of `/dmps/` or add a query.
 */

beforeEach(() => {
  vi.mocked(http.get).mockResolvedValue({} as never);
  vi.mocked(http.put).mockResolvedValue({} as never);
  vi.mocked(http.post).mockResolvedValue({} as never);
});
afterEach(() => vi.clearAllMocks());

const pathOf = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[0][0] as string;

describe("plan ids in API paths", () => {
  it("control: a plan id goes in as it is", async () => {
    await dmpsApi.get("dmp-a");
    expect(pathOf(vi.mocked(http.get))).toBe("/dmps/dmp-a");
  });

  it("get: an id with ../ stays one segment", async () => {
    await dmpsApi.get("../users");
    expect(pathOf(vi.mocked(http.get))).toBe("/dmps/..%2Fusers");
  });

  it("get: an id with ? doesn't add a query", async () => {
    await dmpsApi.get("a?include=all");
    expect(pathOf(vi.mocked(http.get))).toBe("/dmps/a%3Finclude%3Dall");
  });

  it("saveDraft: an id with ../ stays one segment", async () => {
    await dmpsApi.saveDraft("../dmps/dmp-b", {}, 1);
    expect(pathOf(vi.mocked(http.put))).toBe("/dmps/..%2Fdmps%2Fdmp-b/draft");
  });

  it("archive: an id with ../ stays one segment", async () => {
    await dmpsApi.archive("../dmps/dmp-b");
    expect(pathOf(vi.mocked(http.post))).toBe(
      "/dmps/..%2Fdmps%2Fdmp-b/archive",
    );
  });
});

/** Every other `/dmps/:id/…` path of the plans API. */
describe("plan ids in the rest of the plans API's paths", () => {
  const bad = "../x?y";
  const seg = "..%2Fx%3Fy";
  const cases: [
    string,
    () => Promise<unknown>,
    ReturnType<typeof vi.fn>,
    string,
  ][] = [
    [
      "discard",
      () => dmpsApi.discard(bad),
      vi.mocked(http.post),
      `/dmps/${seg}/draft/discard`,
    ],
    [
      "restore",
      () => dmpsApi.restore(bad, 2, 3),
      vi.mocked(http.post),
      `/dmps/${seg}/draft/restore`,
    ],
    [
      "unarchive",
      () => dmpsApi.unarchive(bad),
      vi.mocked(http.post),
      `/dmps/${seg}/unarchive`,
    ],
    [
      "submit",
      () => dmpsApi.submit(bad, 1),
      vi.mocked(http.post),
      `/dmps/${seg}/submit`,
    ],
    [
      "finalize",
      () => dmpsApi.finalize(bad, 1),
      vi.mocked(http.post),
      `/dmps/${seg}/finalize`,
    ],
    [
      "saveMinorEdits",
      () => dmpsApi.saveMinorEdits(bad, 1),
      vi.mocked(http.post),
      `/dmps/${seg}/minor-edits`,
    ],
    [
      "submitRevision",
      () => dmpsApi.submitRevision(bad, 1),
      vi.mocked(http.post),
      `/dmps/${seg}/revisions`,
    ],
    [
      "approve",
      () => dmpsApi.approve(bad, 4, "committee"),
      vi.mocked(http.post),
      `/dmps/${seg}/versions/4/approve`,
    ],
    [
      "reject",
      () => dmpsApi.reject(bad, 4, "committee", "note"),
      vi.mocked(http.post),
      `/dmps/${seg}/versions/4/reject`,
    ],
  ];
  for (const [name, call, fn, path] of cases) {
    it(`${name}: the id stays one segment`, async () => {
      await call();
      expect(pathOf(fn)).toBe(path);
    });
  }

  it("control: a plan id goes in as it is (archive)", async () => {
    await dmpsApi.archive("dmp-a");
    expect(pathOf(vi.mocked(http.post))).toBe("/dmps/dmp-a/archive");
  });
});
