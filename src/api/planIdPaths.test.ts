import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/http", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/http")>("@/api/http");
  return {
    ...actual,
    http: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
  };
});

import { http, setAccessToken } from "@/api/http";
import { tasksApi } from "@/api/tasksApi";
import { aiThreadApi } from "@/api/aiThreadApi";
import { dccApi, resetDccModeForTests } from "@/api/dccApi";
import { runAiAction } from "@/api/aiStream";

/**
 * F5 remediation, phase 2: every API path with a plan id in it (tasks, the
 * AI thread, the checklist, AI actions) keeps the id to one path segment.
 * Other segments (an entry id, an action) are left as they were.
 */

const bad = "../x?y";
const seg = "..%2Fx%3Fy";
const pathOf = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[0][0] as string;

beforeEach(() => {
  vi.mocked(http.get).mockResolvedValue({
    data: [],
    has_more: false,
    answers: [],
  } as never);
  vi.mocked(http.put).mockResolvedValue({} as never);
  vi.mocked(http.post).mockResolvedValue({} as never);
  resetDccModeForTests();
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("tasks", () => {
  it("control: createGenerated with a plan id", async () => {
    await tasksApi.createGenerated("dmp-a", "add", []);
    expect(pathOf(vi.mocked(http.post))).toBe("/dmps/dmp-a/tasks/generated");
  });

  it("createGenerated: the id stays one segment", async () => {
    await tasksApi.createGenerated(bad, "add", []);
    expect(pathOf(vi.mocked(http.post))).toBe(`/dmps/${seg}/tasks/generated`);
  });

  it("reopenOffers: the id stays one segment", async () => {
    await tasksApi.reopenOffers(bad);
    expect(pathOf(vi.mocked(http.get))).toBe(`/dmps/${seg}/reopen-offers`);
  });
});

describe("the AI thread", () => {
  it("control: list for a plan, and for no plan", async () => {
    await aiThreadApi.list("dmp-a");
    await aiThreadApi.list("unscoped");
    expect(vi.mocked(http.get).mock.calls.map(([p]) => p)).toEqual([
      "/dmps/dmp-a/ai-thread",
      "/dmps/unscoped/ai-thread",
    ]);
  });

  it("list: the id stays one segment", async () => {
    await aiThreadApi.list(bad);
    expect(pathOf(vi.mocked(http.get))).toBe(`/dmps/${seg}/ai-thread`);
  });

  it("decide: the id stays one segment; the entry id is left as it was", async () => {
    await aiThreadApi.decide(bad, "entry-1", "accepted");
    expect(pathOf(vi.mocked(http.put))).toBe(`/dmps/${seg}/ai-thread/entry-1`);
  });

  it("clear: the id stays one segment", async () => {
    await aiThreadApi.clear(bad);
    expect(pathOf(vi.mocked(http.post))).toBe(`/dmps/${seg}/ai-thread/clear`);
  });
});

describe("the checklist (already encoded: kept so)", () => {
  it("load: the id stays one segment", async () => {
    await dccApi.load(bad).catch(() => undefined);
    expect(pathOf(vi.mocked(http.get))).toBe(`/dmps/${seg}/dcc`);
  });
});

describe("AI actions", () => {
  const sentTo = async (scope: string) => {
    // Signed in, so the request goes out without asking for a token first.
    setAccessToken("token");
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", fetchMock);
    await runAiAction(scope, "chat", {}).catch(() => undefined);
    setAccessToken(null);
    return String(fetchMock.mock.calls[0][0]);
  };

  it("control: a plan id goes in as it is", async () => {
    expect((await sentTo("dmp-a")).endsWith("/dmps/dmp-a/ai/chat")).toBe(true);
  });

  it("the id stays one segment", async () => {
    expect(await sentTo(bad)).toMatch(/\/dmps\/\.\.%2Fx%3Fy\/ai\/chat$/);
  });
});
