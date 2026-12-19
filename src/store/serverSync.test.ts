import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { projectsApi } from "@/api/projectsApi";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { loadAccountData } from "@/store/serverSync";

/**
 * After sign-in the account's data loads, and the plan last open in this
 * browser is refreshed. That refresh must never close a plan a tab is
 * working on (found by the e2e race test, F12): plan screens open their
 * plan from the URL (F5).
 */

const researcher = {
  user_id: "u1",
  username: "aran",
  name: "Aran",
  surname: "S",
  role: "researcher",
  account_type: "institutional",
};

let refresh: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(useAuthStore.getState(), "restore").mockResolvedValue(undefined as never);
  useAuthStore.setState({ user: researcher as never });
  vi.spyOn(projectsApi, "list").mockResolvedValue([] as never);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([] as never);
  refresh = vi.fn();
  useDmpStore.setState({
    lastActiveDmpId: "dmp-a",
    opening: false,
    refreshDmp: refresh as never,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null as never });
});

describe("loadAccountData and the plan last open", () => {
  it("keeps the plan open when its refresh fails for a passing reason", async () => {
    refresh.mockRejectedValue(
      new ApiError({ status: 0, code: "network", message: "offline" }),
    );
    await loadAccountData();
    expect(refresh).toHaveBeenCalledWith("dmp-a");
    expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-a");
  });

  it("lets go of a plan the server says is gone", async () => {
    refresh.mockRejectedValue(
      new ApiError({ status: 404, code: "dmp_not_found", message: "gone" }),
    );
    await loadAccountData();
    expect(useDmpStore.getState().lastActiveDmpId).toBeNull();
  });

  it("doesn't let go of a plan another screen opened meanwhile", async () => {
    refresh.mockImplementation(async () => {
      // A tab moves to plan B while A's refresh is out.
      useDmpStore.setState({ lastActiveDmpId: "dmp-b" });
      throw new ApiError({ status: 404, code: "dmp_not_found", message: "gone" });
    });
    await loadAccountData();
    expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-b");
  });

  it("leaves a plan screen that's opening its plan to do it", async () => {
    useDmpStore.setState({ opening: true });
    await loadAccountData();
    expect(refresh).not.toHaveBeenCalled();
    expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-a");
  });
});

describe("the plan last opened vs the plan open here (F5 layer 2)", () => {
  it("a gone last-opened plan doesn't close the editor's plan", async () => {
    useDmpStore.setState({ openDmpId: "dmp-a" });
    refresh.mockRejectedValue(
      new ApiError({ status: 404, code: "dmp_not_found", message: "gone" }),
    );
    await loadAccountData();
    expect(useDmpStore.getState().lastActiveDmpId).toBeNull();
    // The plan screen shows "not found" itself (PlanRoute).
    expect(useDmpStore.getState().openDmpId).toBe("dmp-a");
    useDmpStore.setState({ openDmpId: null });
  });
});
