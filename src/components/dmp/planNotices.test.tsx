import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Screens around the action under test, not part of it.
vi.mock("@/layouts/PlanEditorLayout", () => ({ PlanEditorLayout: () => null }));
vi.mock("@/components/dmp/DmpReview", () => ({ DmpReview: () => null }));
vi.mock("@/components/dmp/ReadyChecklist", () => ({
  ReadyChecklist: () => null,
}));
vi.mock("@/components/dcc/DccSummary", () => ({ DccSummary: () => null }));
vi.mock("@/hooks/useDmpReadiness", async (original) => ({
  ...(await original<typeof import("@/hooks/useDmpReadiness")>()),
  useDmpReadiness: () => ({
    checklistItems: [],
    canSubmit: true,
    unmetItems: [],
  }),
}));

import { PlanChanges } from "@/components/dmp/PlanChanges";
import { VersionHistory } from "@/components/dmp/VersionHistory";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { useLocaleStore } from "@/i18n";
import { CreateDmp } from "@/pages/createDMP/CreateDmp";
import { ReviewSubmit } from "@/pages/createDMP/ReviewSubmit";
import {
  useDmpStore,
  type DmpRecord,
  type PlanVersion,
} from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Phase 4 (after audit F-4): a plan screen's own notice, for an action that
 * finishes after the person moved to another plan, names the plan it's
 * about, and doesn't take the person back to it. While they're still on
 * the plan, the notice and the step after it are as before.
 */

type Mode = "independent" | "institutional";

const version = (
  number: number,
  snapshot: Record<string, unknown>,
  status = "approved",
): PlanVersion =>
  ({
    number,
    status,
    edit_type: "major",
    changes: [],
    snapshot,
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    minor_edits: [],
  }) as unknown as PlanVersion;

const inForce = (id: string) => ({
  title: `Plan ${id}`,
  description: "About",
  ethical_issues_exist: false,
});

const record = (
  id: string,
  mode: Mode,
  extra: Partial<DmpRecord> = {},
): DmpRecord =>
  ({
    dmp_id: id,
    title: `Plan ${id}`,
    description: "",
    status: "approved",
    plan_mode: mode,
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    updated_at: new Date("2025-01-02T00:00:00.000Z"),
    dataset_count: 0,
    contributor_count: 0,
    tasks_generated: false,
    active_version: 2,
    versions: [version(1, inForce(id)), version(2, inForce(id))],
    draft: inForce(id),
    ...extra,
  }) as unknown as DmpRecord;

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

let container: HTMLDivElement;
let root: Root;
let go: NavigateFunction;
let pathname = "";
const Probe = () => {
  go = useNavigate();
  pathname = useLocation().pathname;
  return null;
};
const titles = () => useToastStore.getState().toasts.map((t) => t.title);
const button = (name: string) =>
  [...document.body.querySelectorAll("button")]
    .filter((b) => b.textContent?.trim() === name)
    .at(-1)!;
const click = (name: string) => act(async () => button(name).click());

const render = async (path: string, element: React.ReactNode) => {
  await act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[path]}>
            <Probe />
            <Routes>
              <Route path="/dmp/:dmpId/screen" element={element} />
              <Route path="/dmp/:dmpId/edit" element={<p>Editor</p>} />
              <Route path="/dmp/:dmpId/status" element={<p>Status</p>} />
              <Route path="/" element={<p>Home</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
};

/** Plan `id` open in the editor, with `draft` as its working copy. */
const hold = (
  id: string,
  draft: Record<string, unknown>,
  status = "approved",
) =>
  useDmpStore.setState({
    openDmpId: id,
    draft: draft as never,
    status: status as never,
  });

/** The person moves to B's same screen while A's action is out. */
const moveToB = (draft: Record<string, unknown> = inForce("dmp-2")) =>
  act(async () => {
    hold("dmp-2", draft);
    go("/dmp/dmp-2/screen");
  });

const original = { ...useDmpStore.getState() };

beforeEach(() => {
  localStorage.clear();
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useDmpStore.setState({
    openDmpId: null,
    dmps: [],
    finalize: original.finalize,
    submitRevision: original.submitRevision,
    saveMinorEdits: original.saveMinorEdits,
    restoreVersion: original.restoreVersion,
    submitForApproval: original.submitForApproval,
    closeDraft: original.closeDraft,
  });
  vi.restoreAllMocks();
});

describe("PlanChanges: notices after the person moved on", () => {
  const major = (id: string) => ({
    ...inForce(id),
    ethical_issues_exist: true,
  });
  const minor = (id: string) => ({ ...inForce(id), description: "Reworded" });

  const setup = async (mode: Mode, draft: Record<string, unknown>) => {
    useDmpStore.setState({
      dmps: [record("dmp-1", mode), record("dmp-2", mode)],
    });
    hold("dmp-1", draft);
    await render("/dmp/dmp-1/screen", <PlanChanges />);
  };

  it("control: a new version finalized on the plan still open says so as before", async () => {
    useDmpStore.setState({ finalize: vi.fn(async () => true) });
    await setup("independent", major("dmp-1"));
    await click("Finalize new version");
    expect(titles()).toEqual(["New version in force"]);
  });

  it("finalized after moving to B: named", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ finalize: vi.fn(() => done.promise) });
    await setup("independent", major("dmp-1"));
    await click("Finalize new version");
    await moveToB();
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["New version in force \u2014 Plan dmp-1"]);
  });

  it("revision submitted after moving to B: named", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ submitRevision: vi.fn(() => done.promise) });
    await setup("institutional", major("dmp-1"));
    await click("Submit changes for approval");
    await moveToB();
    await act(async () => done.resolve(true));
    expect(titles()).toEqual([
      "Revision submitted for approval \u2014 Plan dmp-1",
    ]);
  });

  it("minor edits saved after moving to B: named", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ saveMinorEdits: vi.fn(() => done.promise) });
    await setup("independent", minor("dmp-1"));
    await click("Save changes");
    await moveToB();
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Changes saved \u2014 Plan dmp-1"]);
  });

  it("changes discarded after moving to B: named", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ restoreVersion: vi.fn(() => done.promise) });
    await setup("independent", minor("dmp-1"));
    await click("Discard changes and go back to version 2");
    await click("Discard changes"); // the confirmation
    await moveToB();
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Back to version 2 \u2014 Plan dmp-1"]);
  });
});

describe("VersionHistory: restoring after the person moved on", () => {
  const setup = async () => {
    useDmpStore.setState({
      dmps: [record("dmp-1", "independent"), record("dmp-2", "independent")],
    });
    hold("dmp-1", inForce("dmp-1"));
    await render("/dmp/dmp-1/screen", <VersionHistory />);
    await click("Restore");
    await click("Restore version 1"); // the confirmation
  };

  it("control: on the plan still open, says so and goes to its editor", async () => {
    useDmpStore.setState({ restoreVersion: vi.fn(async () => true) });
    await setup();
    expect(titles()).toEqual(["Version 1 loaded into the editor"]);
    expect(pathname).toBe("/dmp/dmp-1/edit");
  });

  it("restored after moving to B: named, and the person stays on B", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ restoreVersion: vi.fn(() => done.promise) });
    await setup();
    await moveToB();
    await act(async () => done.resolve(true));
    expect(titles()).toEqual([
      "Version 1 loaded into the editor \u2014 Plan dmp-1",
    ]);
    expect(pathname).toBe("/dmp/dmp-2/screen");
  });
});

describe("ReviewSubmit: finalizing after the person moved on", () => {
  const unsubmitted = (id: string) =>
    record(id, "independent", {
      status: "draft",
      active_version: undefined,
      versions: [],
    });

  const setup = async () => {
    useDmpStore.setState({
      dmps: [unsubmitted("dmp-1"), unsubmitted("dmp-2")],
    });
    hold("dmp-1", inForce("dmp-1"), "draft");
    await render("/dmp/dmp-1/screen", <ReviewSubmit />);
    await click("Finalize plan");
    await click("Finalize plan"); // the confirmation
  };

  it("control: on the plan still open, says so and goes to its status", async () => {
    useDmpStore.setState({ finalize: vi.fn(async () => true) });
    await setup();
    expect(titles()).toEqual(["Plan finalized"]);
    expect(pathname).toBe("/dmp/dmp-1/status");
  });

  it("finalized after moving to B: named, and the person stays on B", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ finalize: vi.fn(() => done.promise) });
    await setup();
    await moveToB(inForce("dmp-2"));
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Plan finalized \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/dmp/dmp-2/screen");
  });
});

describe("CreateDmp: archiving after the person moved on", () => {
  const setup = async () => {
    const draft = (id: string) =>
      record(id, "independent", {
        status: "draft",
        active_version: undefined,
        versions: [],
      });
    useDmpStore.setState({
      dmps: [draft("dmp-1"), draft("dmp-2")],
      saveState: "saved",
      conflict: null,
      heldBack: [],
    });
    hold("dmp-1", inForce("dmp-1"), "draft");
    await render("/dmp/dmp-1/screen", <CreateDmp />);
    await click("Cancel");
    await click("Archive draft"); // the confirmation
  };

  it("control: archived from its own editor, says so and goes home", async () => {
    useDmpStore.setState({
      closeDraft: vi.fn(async () => {
        useDmpStore.setState({ openDmpId: null });
        return "archived" as const;
      }),
    });
    await setup();
    expect(titles()).toEqual(["Draft archived"]);
    expect(pathname).toBe("/");
  });

  it("archived after moving to B: named, and the person stays on B", async () => {
    const done = deferred<"archived">();
    useDmpStore.setState({ closeDraft: vi.fn(() => done.promise) });
    await setup();
    await moveToB();
    await act(async () => done.resolve("archived"));
    expect(titles()).toEqual(["Draft archived \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/dmp/dmp-2/screen");
  });
});

describe("CreateDmp: archiving while the person went to the library (R-4, Phase 6)", () => {
  it("named, and the person isn't taken home from the library", async () => {
    const draft = (id: string) =>
      record(id, "independent", {
        status: "draft",
        active_version: undefined,
        versions: [],
      });
    useDmpStore.setState({
      dmps: [draft("dmp-1")],
      saveState: "saved",
      conflict: null,
      heldBack: [],
    });
    hold("dmp-1", inForce("dmp-1"), "draft");
    const done = deferred<"archived">();
    useDmpStore.setState({ closeDraft: vi.fn(() => done.promise) });
    await act(async () =>
      root.render(
        <HelmetProvider>
          <ConfirmProvider>
            <MemoryRouter initialEntries={["/dmp/dmp-1/screen"]}>
              <Probe />
              <Routes>
                <Route path="/dmp/:dmpId/screen" element={<CreateDmp />} />
                <Route path="/dmps" element={<p>Library</p>} />
                <Route path="/" element={<p>Home</p>} />
              </Routes>
            </MemoryRouter>
          </ConfirmProvider>
        </HelmetProvider>,
      ),
    );
    await click("Cancel");
    await click("Archive draft"); // the confirmation

    // To the library; leaving the editor lets go of the plan.
    await act(async () => {
      go("/dmps");
      useDmpStore.setState({ openDmpId: null });
    });
    await act(async () => done.resolve("archived"));

    expect(titles()).toEqual(["Draft archived \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/dmps");
  });
});

describe("CreateDmp: the plan's own screen showing it archived (Phase 6 regression)", () => {
  it("the editor swapped for the archived notice, same URL: still goes home, notice as before", async () => {
    const draft = (id: string) =>
      record(id, "independent", {
        status: "draft",
        active_version: undefined,
        versions: [],
      });
    useDmpStore.setState({
      dmps: [draft("dmp-1")],
      saveState: "saved",
      conflict: null,
      heldBack: [],
    });
    hold("dmp-1", inForce("dmp-1"), "draft");
    // As PlanRoute does: once the plan is let go of, its URL shows a notice
    // in place of the editor, which unmounts.
    const PlanScreen = () =>
      useDmpStore((s) => s.openDmpId) === null ? (
        <p>This plan is archived</p>
      ) : (
        <CreateDmp />
      );
    const done = deferred<"archived">();
    useDmpStore.setState({ closeDraft: vi.fn(() => done.promise) });
    await act(async () =>
      root.render(
        <HelmetProvider>
          <ConfirmProvider>
            <MemoryRouter initialEntries={["/dmp/dmp-1/screen"]}>
              <Probe />
              <Routes>
                <Route path="/dmp/:dmpId/screen" element={<PlanScreen />} />
                <Route path="/" element={<p>Home</p>} />
              </Routes>
            </MemoryRouter>
          </ConfirmProvider>
        </HelmetProvider>,
      ),
    );
    await click("Cancel");
    await click("Archive draft"); // the confirmation
    await act(async () => useDmpStore.setState({ openDmpId: null }));
    await act(async () => done.resolve("archived"));

    expect(titles()).toEqual(["Draft archived"]);
    expect(pathname).toBe("/");
  });
});
