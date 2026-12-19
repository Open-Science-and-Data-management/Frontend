import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { useDmpStore } from "@/store/dmpStore";
import {
  LegacyPlanRedirect,
  PlanRoute,
  editPath,
  planHome,
  planPath,
} from "@/routes/planRoutes";

// React's act() wants to know it's in a test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const plan = (
  dmp_id: string,
  title: string,
  more: Partial<ServerDmp> = {},
): ServerDmp =>
  ({
    object: "dmp",
    dmp_id,
    project_id: "p1",
    title,
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title },
    draft_revision: 1,
    versions: [],
    ...more,
  }) as ServerDmp;

/** Shows where the router is, so redirects can be checked. */
const Where: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="where">{pathname + search + hash}</p>;
};

/** Lets a test navigate the router, as links and Back/Forward would. */
let go: ReturnType<typeof useNavigate>;
const Go: React.FC = () => {
  go = useNavigate();
  return null;
};

/** The editor screen, standing in for the real page. */
const Editor: React.FC = () => {
  const title = useDmpStore((s) => s.draft.title);
  return <h1>Editing {title}</h1>;
};

let container: HTMLDivElement;
let root: Root;

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

const render = async (url: string | string[]) => {
  const entries = Array.isArray(url) ? url : [url];
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <Routes>
          <Route path="/dmp/:dmpId/edit" element={<PlanRoute><Editor /></PlanRoute>} />
          <Route path="/dmp/create" element={<LegacyPlanRedirect step="edit" />} />
          <Route path="/dmp/dcc" element={<LegacyPlanRedirect step="dcc" />} />
          <Route path="*" element={<Where />} />
        </Routes>
        <Where />
        <Go />
      </MemoryRouter>,
    );
  });
  // Let openDmp's fetch settle.
  await settle();
};

const text = () => container.textContent ?? "";

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id) =>
    plan(id, id === "dmp-a" ? "Plan A" : "Plan B"),
  );
  useDmpStore.setState({
    currentDmpId: null,
    draft: {},
    dmps: [],
    opening: false,
    openError: null,
    saveState: "saved",
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("plan paths (F5)", () => {
  it("put the plan's id in every plan screen's URL", () => {
    expect(planPath("dmp-a", "dcc")).toBe("/dmp/dmp-a/dcc");
    expect(planPath("dmp-a", "status")).toBe("/dmp/dmp-a/status");
    expect(editPath("dmp-a", "dataset", "title")).toBe("/dmp/dmp-a/edit?section=dataset&field=title");
    expect(editPath("dmp-a")).toBe("/dmp/dmp-a/edit");
    expect(planPath("a/b", "review")).toBe("/dmp/a%2Fb/review");
  });

  it("open drafts in the editor and the rest on Status", () => {
    expect(planHome({ dmp_id: "dmp-a", status: "draft" })).toBe("/dmp/dmp-a/edit");
    expect(planHome({ dmp_id: "dmp-a", status: "approved" })).toBe("/dmp/dmp-a/status");
  });
});

describe("PlanRoute (F5)", () => {
  it("opens the plan the URL names before showing the screen", async () => {
    await render("/dmp/dmp-a/edit");
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-a");
    expect(text()).toContain("Editing Plan A");
  });

  it("follows the URL, not the plan another tab left in localStorage", async () => {
    // Another tab opened plan B last; this tab reloads on plan A.
    useDmpStore.setState({ currentDmpId: "dmp-b" });
    await render("/dmp/dmp-a/edit");
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-a");
    expect(text()).toContain("Editing Plan A");
    expect(text()).not.toContain("Plan B");
  });

  it("doesn't reopen a plan closed from its own screen, and says so", async () => {
    await render("/dmp/dmp-a/edit");
    const open = vi.spyOn(useDmpStore.getState(), "openDmp");
    await act(async () => {
      useDmpStore.setState({ currentDmpId: null });
    });
    expect(open).not.toHaveBeenCalled();
    expect(useDmpStore.getState().currentDmpId).toBeNull();
    expect(text()).toContain("This plan is closed");
    expect(text()).not.toContain("Editing");
  });

  it("follows Back and Forward between two plans", async () => {
    await render(["/dmp/dmp-a/edit", "/dmp/dmp-b/edit"]);
    expect(text()).toContain("Editing Plan B");
    await act(async () => go(-1));
    await settle();
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-a");
    expect(text()).toContain("Editing Plan A");
    await act(async () => go(1));
    await settle();
    expect(text()).toContain("Editing Plan B");
  });
});

describe("a late answer from the plan left behind (F5, review A)", () => {
  it("doesn't touch the plan opened since", async () => {
    let answerA!: (p: ServerDmp) => void;
    vi.mocked(dmpsApi.get).mockImplementation((id) =>
      id === "dmp-a"
        ? new Promise((resolve) => (answerA = resolve))
        : Promise.resolve(plan("dmp-b", "Plan B")),
    );
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("Opening the plan");
    // The person moves to plan B before A has loaded.
    await act(async () => go("/dmp/dmp-b/edit"));
    await settle();
    expect(text()).toContain("Editing Plan B");
    // A answers now.
    await act(async () => answerA(plan("dmp-a", "Plan A")));
    await settle();
    const state = useDmpStore.getState();
    expect(state.currentDmpId).toBe("dmp-b");
    expect(state.draft.title).toBe("Plan B");
    expect(state.opening).toBe(false);
    expect(text()).toContain("Editing Plan B");
    // A's card in the library is up to date, which is harmless.
    expect(state.dmps.find((d) => d.dmp_id === "dmp-a")?.title).toBe("Plan A");
  });

  it("doesn't put up an error for the plan left behind", async () => {
    let failA!: (e: unknown) => void;
    vi.mocked(dmpsApi.get).mockImplementation((id) =>
      id === "dmp-a"
        ? new Promise((_, reject) => (failA = reject))
        : Promise.resolve(plan("dmp-b", "Plan B")),
    );
    await render("/dmp/dmp-a/edit");
    await act(async () => go("/dmp/dmp-b/edit"));
    await settle();
    await act(async () =>
      failA(new ApiError({ status: 404, code: "dmp_not_found", message: "x" })),
    );
    await settle();
    expect(useDmpStore.getState().openError).toBeNull();
    expect(text()).toContain("Editing Plan B");
  });

  it("ignores an older copy of the same plan than the one it has", async () => {
    await render("/dmp/dmp-a/edit");
    // A save moved the plan to revision 3; then a slow read of revision 1
    // (asked before the save) answers.
    await act(async () => {
      useDmpStore.setState({
        draft: { title: "Saved title" },
        draftRevision: 3,
        saveState: "saved",
      });
    });
    vi.mocked(dmpsApi.get).mockResolvedValueOnce(
      plan("dmp-a", "Old title", { draft_revision: 1 }),
    );
    await act(async () => {
      await useDmpStore.getState().refreshDmp("dmp-a");
    });
    expect(useDmpStore.getState().draft.title).toBe("Saved title");
    expect(useDmpStore.getState().draftRevision).toBe(3);
  });
});

describe("a plan that can't be opened (F5, review C)", () => {
  it("says not found, and doesn't show another plan instead", async () => {
    useDmpStore.setState({ currentDmpId: "dmp-b" });
    vi.mocked(dmpsApi.get).mockRejectedValue(
      new ApiError({ status: 404, code: "dmp_not_found", message: "x" }),
    );
    await render("/dmp/nope/edit");
    expect(text()).toContain("This plan can't be found");
    expect(text()).not.toContain("Editing");
    expect(text()).toContain("/dmp/nope/edit"); // no redirect
    expect(container.querySelector("button")?.textContent).not.toBe("Try again");
  });

  it("says when the account has no access", async () => {
    vi.mocked(dmpsApi.get).mockRejectedValue(
      new ApiError({ status: 403, code: "permission_denied", message: "x" }),
    );
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("This account can't open plans");
    expect(text()).not.toContain("Editing");
  });

  it("offers a retry when the server can't be reached", async () => {
    vi.mocked(dmpsApi.get).mockRejectedValueOnce(
      new ApiError({ status: 0, code: "network", message: "x" }),
    );
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("The plan didn't open");
    const retry = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Try again",
    );
    expect(retry).toBeDefined();
    await act(async () => retry!.click());
    await settle();
    expect(text()).toContain("Editing Plan A");
  });
});

describe("an archived plan (F5, review B)", () => {
  it("shows as archived when its URL is visited again (Back after archiving)", async () => {
    vi.mocked(dmpsApi.get).mockResolvedValue(
      plan("dmp-a", "Plan A", { archived_at: "2025-02-01T00:00:00.000Z" }),
    );
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("This plan is archived");
    expect(text()).not.toContain("Editing");
    // Let go of, so nothing autosaves into it.
    expect(useDmpStore.getState().currentDmpId).toBeNull();
  });

  it("notices an archive from another tab when this one is looked at again", async () => {
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("Editing Plan A");
    vi.mocked(dmpsApi.get).mockResolvedValue(
      plan("dmp-a", "Plan A", { archived_at: "2025-02-01T00:00:00.000Z" }),
    );
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await settle();
    expect(text()).toContain("This plan is archived");
    expect(useDmpStore.getState().currentDmpId).toBeNull();
  });

  it("keeps unsaved edits made in this tab when another archived it", async () => {
    await render("/dmp/dmp-a/edit");
    await act(async () => {
      useDmpStore.setState({ draft: { title: "Mine" }, saveState: "unsaved" });
    });
    vi.mocked(dmpsApi.get).mockResolvedValue(
      plan("dmp-a", "Plan A", { archived_at: "2025-02-01T00:00:00.000Z" }),
    );
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await settle();
    expect(text()).toContain("This plan is archived");
    expect(text()).toContain("Unsaved changes in this tab are still kept");
    expect(useDmpStore.getState().currentDmpId).toBe("dmp-a");
    expect(useDmpStore.getState().draft.title).toBe("Mine");
  });
});

describe("old plan URLs (F5)", () => {
  it("go to the same screen of the plan last open, keeping the query", async () => {
    useDmpStore.setState({ currentDmpId: "dmp-a" });
    await render("/dmp/create?section=dataset");
    expect(text()).toContain("/dmp/dmp-a/edit?section=dataset");
  });

  it("keep several query parameters and the hash", async () => {
    useDmpStore.setState({ currentDmpId: "dmp-a" });
    await render("/dmp/create?section=dataset&field=title#notes");
    expect(text()).toContain("/dmp/dmp-a/edit?section=dataset&field=title#notes");
    expect(text()).not.toContain("/dmp/create");
  });

  it("go to the plan list when no plan was open", async () => {
    await render("/dmp/create");
    expect(text()).toContain("/dmps");
  });
});
