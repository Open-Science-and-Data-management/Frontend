import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { Upload } from "@/pages/upload/Upload";

/**
 * F5 Step 0, invariant 7: starting a plan by hand goes to the URL of the
 * plan that was made, and nowhere when none was opened here (the person
 * moved to another plan, or someone else signed in, meanwhile).
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
};

const Where: React.FC = () => {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
};

/** Lets a test leave the page, as a link elsewhere would. */
let go: ReturnType<typeof useNavigate>;
const Go: React.FC = () => {
  go = useNavigate();
  return null;
};

let container: HTMLDivElement;
let root: Root;

const render = async () => {
  await act(async () => {
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/upload?project=proj-1"]}>
          <Routes>
            <Route path="/upload" element={<Upload />} />
            <Route path="*" element={<Where />} />
          </Routes>
          <Go />
        </MemoryRouter>
      </HelmetProvider>,
    );
  });
};

const where = () =>
  container.querySelector('[data-testid="where"]')?.textContent ?? null;
const startByHand = async () => {
  const button = [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Skip AI and fill it in myself"),
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
};

let startManual: ReturnType<typeof vi.fn>;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useProjectStore.setState({
    projects: [{ project_id: "proj-1", project_name: "Project 1" }],
    files: [],
  } as never);
  startManual = vi.fn();
  useDmpStore.setState({ startManual } as never);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("starting a plan by hand goes to that plan's URL (F5 invariant 7)", () => {
  it("goes to the editor of the plan made, by its id", async () => {
    startManual.mockResolvedValueOnce("dmp-new");
    await render();
    await startByHand();
    expect(startManual).toHaveBeenCalledWith("proj-1");
    expect(where()).toBe("/dmp/dmp-new/edit");
  });

  it("goes nowhere when the plan wasn't opened here", async () => {
    startManual.mockResolvedValueOnce(undefined);
    await render();
    await startByHand();
    expect(where()).toBeNull();
  });

  it("the plan last opened doesn't decide where it goes", async () => {
    useDmpStore.setState({ lastActiveDmpId: "dmp-old", openDmpId: "dmp-old" });
    startManual.mockResolvedValueOnce("dmp-new");
    await render();
    await startByHand();
    expect(where()).toBe("/dmp/dmp-new/edit");
  });

  it("made after the page was left: stays where the person went", async () => {
    const made = deferred<string>();
    startManual.mockReturnValueOnce(made.promise);
    await render();
    await startByHand();
    await act(async () => go("/dmps"));
    expect(where()).toBe("/dmps");
    await act(async () => made.resolve("dmp-new"));
    expect(where()).toBe("/dmps");
  });
});
