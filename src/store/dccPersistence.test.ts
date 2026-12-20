import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return { ...actual, http: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});
vi.mock("@/api/aiStream", () => ({ streamAiAction: vi.fn() }));

import { ApiError, http } from "@/api/http";
import { resetDccModeForTests } from "@/api/dccApi";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { storageKey } from "@/store/persist";

/**
 * Phase 9, through the checklist store and the real storage layer, as the
 * deployed app runs (no /dcc route on the backend, so answers are local).
 */

const get = vi.mocked(http.get);
const signIn = (id: string | null) =>
  useAuthStore.setState({
    userId: id,
    user: id ? ({ user_id: id, role: "researcher" } as never) : null,
  });
/** As the editor holds plan P open for whoever is signed in. */
const openP = () =>
  useDmpStore.setState({ openDmpId: "P", status: "draft" } as never);
const answers = () => useDccStore.getState().answers;

beforeEach(() => {
  localStorage.clear();
  resetDccModeForTests();
  get.mockReset();
  get.mockRejectedValue(
    new ApiError({
      status: 404,
      code: "not_found_error",
      message: "Cannot GET",
    }),
  );
  signIn(null);
});
afterEach(() => {
  signIn(null);
  vi.restoreAllMocks();
});

describe("DCC answers kept on the device, per person (Phase 9)", () => {
  it("control: u1's answer is there for u1 on the next load", async () => {
    signIn("u1");
    openP();
    await useDccStore.getState().load("P");
    await useDccStore.getState().answerOther("data-1", "consent forms");
    await useDccStore.getState().load("P");
    expect(answers()["data-1"]?.other_text).toBe("consent forms");
  });

  it("u1 answers, signs out, u2 signs in and opens the checklist: none of u1's answers", async () => {
    signIn("u1");
    openP();
    await useDccStore.getState().load("P");
    await useDccStore.getState().answerOther("data-1", "consent forms");
    signIn(null);
    signIn("u2");
    await useDccStore.getState().load("P");
    expect(answers()).toEqual({});
    expect(useDccStore.getState().status).toBe("ready");
  });

  it("u1 → u2 → u1: u1's answer is back", async () => {
    signIn("u1");
    openP();
    await useDccStore.getState().load("P");
    await useDccStore.getState().skip("data-1");
    signIn(null);
    signIn("u2");
    await useDccStore.getState().load("P");
    signIn(null);
    signIn("u1");
    await useDccStore.getState().load("P");
    expect(Object.keys(answers())).toEqual(["data-1"]);
  });

  it('malformed old entries never become an "undefined" answer', async () => {
    localStorage.setItem(
      storageKey("dcc/P"),
      JSON.stringify([
        { foo: 1 },
        { item_id: "x", status: "answered", option_ids: [] },
      ]),
    );
    signIn("u1");
    await useDccStore.getState().load("P");
    expect(answers()).toEqual({});
    expect(useDccStore.getState().status).toBe("ready");
  });
});

describe("server mode: u1's save settling after u2 opened the same plan (F9-2)", () => {
  it("u2's checklist shows nothing of u1's", async () => {
    const put = vi.mocked(http.put);
    put.mockReset();
    get.mockReset();
    get.mockResolvedValue({ answers: [] });
    signIn("u1");
    openP();
    await useDccStore.getState().load("P");
    let resolve!: (v: unknown) => void;
    put.mockReturnValueOnce(new Promise((r) => (resolve = r)) as never);
    const saving = useDccStore.getState().answerOther("data-1", "u1 secret");
    signIn(null);
    signIn("u2");
    openP();
    await useDccStore.getState().load("P");
    resolve({
      item_id: "data-1",
      status: "answered",
      option_ids: [],
      other_text: "u1 secret",
      answered_by: "u1",
      answered_at: "2026-12-13T00:00:00.000Z",
    });
    await expect(saving).resolves.toBeUndefined();
    expect(answers()).toEqual({});
  });
});
