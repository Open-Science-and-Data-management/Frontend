import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "@/api/http";
import { QuotaIndicator } from "@/components/ui/quota-indicator";
import { setSessionUserId } from "@/config/current-user";
import { useLocale, useLocaleStore } from "@/i18n";
import { useQuotaStore } from "@/store/quotaStore";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const answer = (body: unknown) =>
  vi.spyOn(http, "get").mockResolvedValue(body as never);
const refresh = () => act(() => useQuotaStore.getState().refresh());
const state = () => useQuotaStore.getState();

let host: HTMLDivElement;
let root: Root;
const Shell = () => {
  useLocale();
  return <QuotaIndicator />;
};
const show = () => act(async () => root.render(<Shell />));
const shown = () => host.textContent ?? "";

const REAL = {
  object: "ai_quota",
  limit: 100_000,
  used: 2_500,
  remaining: 97_500,
  resets_at: "2027-01-01T00:00:00.000Z",
};

beforeEach(() => {
  setSessionUserId("u1");
  useLocaleStore.getState().setLocale("en");
  useQuotaStore.setState({ quota: null, status: "idle" });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("an answer as the backend gives it", () => {
  it("is ready with the server's figures", async () => {
    answer(REAL);
    await refresh();
    expect(state().status).toBe("ready");
    expect(state().quota).toEqual({
      limit: 100_000,
      used: 2_500,
      resets_at: new Date("2027-01-01T00:00:00.000Z"),
    });
    expect(state().tokensLeft()).toBe(97_500);
  });

  it("asks GET /ai/quota", async () => {
    const get = answer(REAL);
    await refresh();
    expect(get).toHaveBeenCalledWith("/ai/quota");
  });

  it("no reset date: none claimed", async () => {
    answer({ ...REAL, resets_at: null });
    await refresh();
    expect(state().status).toBe("ready");
    expect(state().quota?.resets_at).toBeNull();
  });

  it("the reset date left out: none claimed, as before", async () => {
    const { resets_at: _left, ...rest } = REAL;
    answer(rest);
    await refresh();
    expect(state().status).toBe("ready");
    expect(state().quota?.resets_at).toBeNull();
  });

  it("only limit, used and resets_at, as the tests' own servers give it", async () => {
    answer({ limit: 0, used: 0, resets_at: null });
    await refresh();
    expect(state().status).toBe("ready");
    expect(state().tokensLeft()).toBe(Number.POSITIVE_INFINITY);
  });

  it("is shown as the figures it gave", async () => {
    answer(REAL);
    await refresh();
    await show();
    expect(shown()).toContain("97,500");
    expect(shown()).not.toContain("unavailable");
  });
});

describe("an answer not in the API's shape", () => {
  const { used: _u, ...noUsed } = REAL;
  const { limit: _l, ...noLimit } = REAL;
  it.each([
    ["no used", noUsed],
    ["no limit", noLimit],
    ["neither", { served: "u1" }],
    ["used as text", { ...REAL, used: "2500" }],
    ["limit as text", { ...REAL, limit: "100000" }],
    ["used null", { ...REAL, used: null }],
    ["limit null", { ...REAL, limit: null }],
    ["used below zero", { ...REAL, used: -1 }],
    ["limit below zero", { ...REAL, limit: -1 }],
    ["used not whole", { ...REAL, used: 2.5 }],
    ["a reset date that isn't a date", { ...REAL, resets_at: "soon" }],
    ["a reset date as a number", { ...REAL, resets_at: 1_798_761_600_000 }],
    ["null", null],
    ["a list", []],
    ["text", "ok"],
  ])("%s: unavailable, never ready", async (_why, body) => {
    answer(body);
    await refresh();
    expect(state().status).toBe("error");
    expect(state().quota).toBeNull();
    expect(state().tokensLeft()).toBeNull();
  });

  it("shown as unavailable, never as a made-up figure", async () => {
    answer(noUsed);
    await refresh();
    await show();
    expect(shown()).toContain("AI budget unavailable");
    expect(shown()).not.toMatch(/\d/);
  });

  it("in Thai too", async () => {
    answer(noLimit);
    await refresh();
    await act(() => useLocaleStore.getState().setLocale("th"));
    await show();
    expect(shown()).toContain("ดูงบโทเคน AI ไม่ได้ในขณะนี้");
  });

  it("an answer like the tests' played server once gave: unavailable on screen", async () => {
    answer({ served: "u1" });
    await refresh();
    await show();
    expect(shown()).toContain("AI budget unavailable");
  });

  it("after a good answer: keeps that one, as a failed request does", async () => {
    answer(REAL);
    await refresh();
    answer(noUsed);
    await refresh();
    expect(state().status).toBe("error");
    expect(state().quota?.used).toBe(2_500);
    expect(state().tokensLeft()).toBe(97_500);
  });

  it("the same as a request that failed", async () => {
    vi.spyOn(http, "get").mockRejectedValue(new Error("down"));
    await refresh();
    const failed = { status: state().status, quota: state().quota };
    useQuotaStore.setState({ quota: null, status: "idle" });
    answer(noUsed);
    await refresh();
    expect({ status: state().status, quota: state().quota }).toEqual(failed);
  });

  it("the pre-flight check lets the call through to the server to decide", async () => {
    answer(noUsed);
    await refresh();
    expect(state().hasTokensFor(1_000_000)).toBe(true);
  });
});
