import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { useDmpStore } from "@/store/dmpStore";
import { PlanRoute } from "@/routes/planRoutes";

/**
 * F5 Step 0, invariant 8: a plan screen's URL whose id isn't a plan id
 * (`..%2Fusers`, `a%3Fb`, …) opens nothing. React Router hands the id over
 * decoded, so without a check it would go into API paths as it is
 * (`/dmps/../users` → `/users`) and into the plan last opened.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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

const Where: React.FC = () => {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
};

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

const render = async (url: string) => {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="/dmp/:dmpId/edit"
            element={
              <PlanRoute>
                <Editor />
              </PlanRoute>
            }
          />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await settle();
};

const text = () => container.textContent ?? "";
const where = () =>
  container.querySelector('[data-testid="where"]')?.textContent ?? null;
const get = () => vi.mocked(dmpsApi.get);

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id) =>
    plan(id, `Plan ${id}`),
  );
  useDmpStore.setState({
    openDmpId: null,
    lastActiveDmpId: "dmp-last",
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

describe("a plan URL whose id isn't a plan id (F5 invariant 8)", () => {
  it("control: a well-formed id opens its plan", async () => {
    await render("/dmp/dmp-a/edit");
    expect(text()).toContain("Editing Plan dmp-a");
    expect(get()).toHaveBeenCalledWith("dmp-a");
    expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-a");
  });

  for (const [label, url] of [
    ["a path out of /dmps (../users)", "/dmp/..%2Fusers/edit"],
    ["another plan's path (../dmps/dmp-b)", "/dmp/..%2Fdmps%2Fdmp-b/edit"],
    ["a query in the id (a?b)", "/dmp/a%3Finclude%3Dall/edit"],
    ["a space and quotes", "/dmp/a%20%22b%22/edit"],
  ] as const) {
    it(`${label}: nothing is fetched, nothing opens, and it says not found`, async () => {
      await render(url);
      expect(get()).not.toHaveBeenCalled();
      expect(useDmpStore.getState().openDmpId).toBeNull();
      expect(container.querySelector('[role="alert"]')).not.toBeNull();
      expect(text()).not.toContain("Editing");
    });

    it(`${label}: the plan last opened is left as it was`, async () => {
      await render(url);
      expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-last");
    });
  }

  it("a malformed id after a plan was open doesn't close or replace it", async () => {
    await render("/dmp/dmp-a/edit");
    expect(useDmpStore.getState().openDmpId).toBe("dmp-a");
    get().mockClear();
    // A new page load at the malformed URL (a router keeps its first URL
    // across re-renders, so the tab is mounted afresh).
    act(() => root.unmount());
    root = createRoot(container);
    await render("/dmp/..%2Fusers/edit");
    expect(where()).toBeNull();
    expect(get()).not.toHaveBeenCalled();
    expect(useDmpStore.getState().openDmpId).toBe("dmp-a");
    expect(useDmpStore.getState().lastActiveDmpId).toBe("dmp-a");
  });
});
