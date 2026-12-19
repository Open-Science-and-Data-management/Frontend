import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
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

const plan = (dmp_id: string, title: string): ServerDmp =>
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
  }) as ServerDmp;

/** Shows where the router is, so redirects can be checked. */
const Where: React.FC = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
};

/** The editor screen, standing in for the real page. */
const Editor: React.FC = () => {
  const title = useDmpStore((s) => s.draft.title);
  return <h1>Editing {title}</h1>;
};

let container: HTMLDivElement;
let root: Root;

const render = async (url: string) => {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/dmp/:dmpId/edit" element={<PlanRoute><Editor /></PlanRoute>} />
          <Route path="/dmp/create" element={<LegacyPlanRedirect step="edit" />} />
          <Route path="*" element={<Where />} />
        </Routes>
        <Where />
      </MemoryRouter>,
    );
  });
  // Let openDmp's fetch settle.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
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
  useDmpStore.setState({ currentDmpId: null, draft: {}, dmps: [] });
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

  it("doesn't reopen a plan closed from its own screen", async () => {
    await render("/dmp/dmp-a/edit");
    const open = vi.spyOn(useDmpStore.getState(), "openDmp");
    await act(async () => {
      useDmpStore.setState({ currentDmpId: null });
    });
    expect(open).not.toHaveBeenCalled();
    expect(useDmpStore.getState().currentDmpId).toBeNull();
  });
});

describe("old plan URLs (F5)", () => {
  it("go to the same screen of the plan last open, keeping the query", async () => {
    useDmpStore.setState({ currentDmpId: "dmp-a" });
    await render("/dmp/create?section=dataset");
    expect(text()).toContain("/dmp/dmp-a/edit?section=dataset");
  });

  it("go to the plan list when no plan was open", async () => {
    await render("/dmp/create");
    expect(text()).toContain("/dmps");
  });
});
