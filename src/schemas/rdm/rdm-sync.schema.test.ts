import { describe, expect, it } from "vitest";
import { rdmSyncSchema } from "./rdm-sync.schema";

const synced = {
  object: "rdm_sync",
  dmp_id: "0193-plan",
  status: "synced",
  version_number: 2,
  synced_version: 2,
  attempts: 1,
  max_attempts: 6,
  next_attempt_at: null,
  last_error: null,
  rdm_url: "https://rdm.example/abcde/",
  synced_at: "2026-12-15T08:00:00.000Z",
  worker_enabled: true,
};

const notQueued = {
  object: "rdm_sync",
  dmp_id: "0193-plan",
  status: "not_queued",
  version_number: null,
  synced_version: null,
  attempts: 0,
  max_attempts: 6,
  next_attempt_at: null,
  last_error: null,
  rdm_url: null,
  synced_at: null,
  worker_enabled: true,
};

describe("rdmSyncSchema", () => {
  it("reads a plan that reached GakuNin RDM", () => {
    expect(rdmSyncSchema.parse(synced)).toEqual(synced);
  });

  it("reads a plan never queued, with every field the backend leaves empty", () => {
    expect(rdmSyncSchema.parse(notQueued)).toEqual(notQueued);
  });

  it("reads one waiting to be tried again", () => {
    const waiting = {
      ...notQueued,
      status: "queued",
      version_number: 3,
      synced_version: 2,
      attempts: 2,
      next_attempt_at: "2026-12-15T08:04:00.000Z",
      last_error: "GRDM 503: Service Unavailable",
      rdm_url: "https://rdm.example/abcde/",
      synced_at: "2026-12-14T08:00:00.000Z",
    };
    expect(rdmSyncSchema.parse(waiting)).toEqual(waiting);
  });

  it.each(["sending", "failed"])("reads status %s", (status) => {
    expect(rdmSyncSchema.parse({ ...synced, status }).status).toBe(status);
  });

  it("refuses a status it doesn't know", () => {
    expect(rdmSyncSchema.safeParse({ ...synced, status: "lost" }).success).toBe(
      false,
    );
  });

  it("refuses something that isn't an rdm_sync", () => {
    expect(rdmSyncSchema.safeParse({ ...synced, object: "dmp" }).success).toBe(
      false,
    );
  });

  it.each(["dmp_id", "status", "attempts", "max_attempts", "worker_enabled"])(
    "refuses one without %s",
    (field) => {
      const { [field]: _gone, ...rest } = synced as Record<string, unknown>;
      expect(rdmSyncSchema.safeParse(rest).success).toBe(false);
    },
  );

  it.each([
    "javascript:alert(1)",
    "data:text/html,hi",
    "not a link",
    "ftp://rdm.example/x",
  ])("keeps no link it wouldn't be safe to open: %s", (rdm_url) => {
    expect(rdmSyncSchema.parse({ ...synced, rdm_url }).rdm_url).toBeNull();
  });

  it("keeps an http link", () => {
    expect(
      rdmSyncSchema.parse({ ...synced, rdm_url: "http://rdm.example/x" })
        .rdm_url,
    ).toBe("http://rdm.example/x");
  });
});
