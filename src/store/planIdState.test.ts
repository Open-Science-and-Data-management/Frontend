import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import {
  migrateDmpsState,
  planIdOrNull,
  useDmpStore,
} from "@/store/dmpStore";
import { storageKey } from "@/store/persist";

/**
 * F5 layer 2, step 1: the plan open in this tab's editor (`openDmpId`,
 * never stored) and the plan last opened in this browser
 * (`lastActiveDmpId`, stored, for Home and old URLs) are two things.
 */

const KEY = storageKey("dmps");
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null");
const store = () => useDmpStore.getState();

const plan = (dmp_id: string): ServerDmp => ({
  object: "dmp",
  dmp_id,
  project_id: "p1",
  title: dmp_id,
  description: "",
  language: "eng",
  status: "draft",
  plan_mode: "institutional",
  active_version: null,
  created_at: "2025-01-01T00:00:00.000Z",
  updated_at: "2025-01-02T00:00:00.000Z",
  archived_at: null,
  researcher: { user_id: "u1", name: "Aran" },
  draft: { title: dmp_id },
  draft_revision: 1,
  versions: [],
});

const rehydrateFrom = async (value: unknown) => {
  localStorage.setItem(KEY, JSON.stringify(value));
  await useDmpStore.persist.rehydrate();
};

beforeEach(() => {
  localStorage.clear();
  useDmpStore.setState({ openDmpId: null, lastActiveDmpId: null, dmps: [] });
});
afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, lastActiveDmpId: null });
  vi.restoreAllMocks();
});

describe("which ids may be stored", () => {
  it("takes ids, and nothing that isn't one", () => {
    expect(planIdOrNull("019a2c7e-4b1f-7d3a-9c2e-5f8a1b6d4e70")).toBe(
      "019a2c7e-4b1f-7d3a-9c2e-5f8a1b6d4e70",
    );
    expect(planIdOrNull("dmp-1")).toBe("dmp-1");
    for (const bad of [null, undefined, 42, {}, [], "", " ", "../x", "a/b", "-x", "x".repeat(101), "dmp 1"])
      expect(planIdOrNull(bad)).toBeNull();
  });
});

describe("migrating stored state", () => {
  it("carries version 4's currentDmpId over as the plan last opened", () => {
    expect(migrateDmpsState({ currentDmpId: "dmp-7" }, 4)).toEqual({ lastActiveDmpId: "dmp-7" });
  });

  it("drops a missing or malformed id", () => {
    for (const persisted of [{}, { currentDmpId: null }, { currentDmpId: 5 }, { currentDmpId: "<script>" }, null, "junk", undefined])
      expect(migrateDmpsState(persisted, 4)).toEqual({ lastActiveDmpId: null });
  });

  it("starts with none from older or newer versions", () => {
    expect(migrateDmpsState({ currentDmpId: "dmp-7" }, 3)).toEqual({ lastActiveDmpId: null });
    expect(migrateDmpsState({ lastActiveDmpId: "dmp-7" }, 6)).toEqual({ lastActiveDmpId: null });
  });

  it("reloading with version 4 stored: last opened is kept, nothing is open", async () => {
    await rehydrateFrom({ state: { currentDmpId: "dmp-7" }, version: 4 });
    expect(store().lastActiveDmpId).toBe("dmp-7");
    expect(store().openDmpId).toBeNull();
  });

  it("an open plan stored by hand (or by a bug) is never taken", async () => {
    await rehydrateFrom({ state: { openDmpId: "dmp-8", lastActiveDmpId: "dmp-7" }, version: 5 });
    expect(store().openDmpId).toBeNull();
    expect(store().lastActiveDmpId).toBe("dmp-7");
  });

  it("a malformed stored id at the current version is dropped", async () => {
    await rehydrateFrom({ state: { lastActiveDmpId: { evil: true } }, version: 5 });
    expect(store().lastActiveDmpId).toBeNull();
  });
});

describe("open here vs last opened", () => {
  beforeEach(() => {
    vi.spyOn(dmpsApi, "get").mockImplementation(async (id) => plan(id));
  });

  const open = async (id: string) => {
    store().openDmp(id);
    await vi.waitFor(() => expect(store().opening).toBe(false));
  };

  it("opening a plan makes it both, and only the last opened is stored", async () => {
    await open("dmp-1");
    expect(store().openDmpId).toBe("dmp-1");
    expect(store().lastActiveDmpId).toBe("dmp-1");
    expect(stored().state).toEqual({ lastActiveDmpId: "dmp-1" });
    expect(stored().version).toBe(5);
  });

  it("letting go of an archived plan clears both when it was the last opened", async () => {
    await open("dmp-1");
    expect(store().releasePlan("dmp-1")).toBe(true);
    expect(store().openDmpId).toBeNull();
    expect(store().lastActiveDmpId).toBeNull();
  });

  it("letting go keeps a different last-opened plan", async () => {
    await open("dmp-1");
    // Another tab opened dmp-2 since, and this tab picked that up.
    useDmpStore.setState({ lastActiveDmpId: "dmp-2" });
    store().releasePlan("dmp-1");
    expect(store().lastActiveDmpId).toBe("dmp-2");
  });
});
