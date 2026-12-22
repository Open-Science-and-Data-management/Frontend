import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return { ...actual, http: { get: vi.fn(), post: vi.fn() } };
});

import { ApiError, http } from "@/api/http";
import { NOTHING_TO_SEND, getRdmSync, requestRdmSync } from "./rdmApi";

const get = vi.mocked(http.get);
const post = vi.mocked(http.post);

const apiError = (status: number, code: string) =>
  new ApiError({ status, code, message: code });

const sync = (over: object = {}) => ({
  object: "rdm_sync",
  dmp_id: "p1",
  status: "queued",
  version_number: 2,
  synced_version: 1,
  attempts: 0,
  max_attempts: 6,
  next_attempt_at: "2026-12-15T08:00:00.000Z",
  last_error: null,
  rdm_url: null,
  synced_at: null,
  worker_enabled: true,
  ...over,
});

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe("getRdmSync", () => {
  it("asks for the plan's status and gives it back as read", async () => {
    get.mockResolvedValue(sync({ status: "synced" }));
    expect(await getRdmSync("p1")).toEqual(sync({ status: "synced" }));
    expect(get).toHaveBeenCalledWith("/dmps/p1/rdm");
  });

  it("puts the plan's id in the path safely", async () => {
    get.mockResolvedValue(sync());
    await getRdmSync("a/b?c");
    expect(get).toHaveBeenCalledWith("/dmps/a%2Fb%3Fc/rdm");
  });

  it("gives a plan never queued back as such", async () => {
    get.mockResolvedValue(
      sync({
        status: "not_queued",
        version_number: null,
        synced_version: null,
      }),
    );
    expect((await getRdmSync("p1")).status).toBe("not_queued");
  });

  it("refuses an answer that isn't an rdm_sync", async () => {
    get.mockResolvedValue({ object: "dmp", dmp_id: "p1" });
    await expect(getRdmSync("p1")).rejects.toThrow();
  });

  it.each([
    [404, "dmp_not_found"],
    [403, "permission_denied"],
    [403, "plan_not_reviewable"],
    [409, "plan_not_in_force"],
  ])("passes a %i %s on", async (status, code) => {
    get.mockRejectedValue(apiError(status, code));
    await expect(getRdmSync("p1")).rejects.toMatchObject({ status, code });
  });
});

describe("requestRdmSync", () => {
  it("asks to send the plan again and gives back its new status", async () => {
    post.mockResolvedValue(sync());
    expect(await requestRdmSync("p1")).toEqual(sync());
    expect(post).toHaveBeenCalledWith("/dmps/p1/rdm/sync");
  });

  it("takes a plan not in force as nothing to send, not a failure", async () => {
    post.mockRejectedValue(apiError(409, "plan_not_in_force"));
    expect(await requestRdmSync("p1")).toBe(NOTHING_TO_SEND);
  });

  it("passes plan_not_in_force on when it isn't a 409", async () => {
    post.mockRejectedValue(apiError(400, "plan_not_in_force"));
    await expect(requestRdmSync("p1")).rejects.toMatchObject({
      status: 400,
      code: "plan_not_in_force",
    });
  });

  it("passes any other 409 on", async () => {
    post.mockRejectedValue(apiError(409, "draft_conflict"));
    await expect(requestRdmSync("p1")).rejects.toMatchObject({
      status: 409,
      code: "draft_conflict",
    });
  });

  it.each([
    [403, "plan_not_reviewable"],
    [403, "permission_denied"],
    [404, "dmp_not_found"],
    [0, "network"],
  ])("passes a %i %s on", async (status, code) => {
    post.mockRejectedValue(apiError(status, code));
    await expect(requestRdmSync("p1")).rejects.toMatchObject({ status, code });
  });

  it("refuses an answer that isn't an rdm_sync", async () => {
    post.mockResolvedValue({ object: "list" });
    await expect(requestRdmSync("p1")).rejects.toThrow();
  });
});
