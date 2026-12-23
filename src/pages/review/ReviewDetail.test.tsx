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

// What the reviewer reads, not the decision under test.
vi.mock("@/components/dmp/DmpReview", () => ({ DmpReview: () => null }));
vi.mock("@/components/dcc/DccSummary", () => ({ DccSummary: () => null }));
vi.mock("@/components/dmp/RdmSyncPanel", () => ({ RdmSyncPanel: () => null }));
vi.mock("@/components/review/ChangeList", () => ({ ChangeList: () => null }));
vi.mock("@/components/review/VersionHistory", () => ({
  VersionHistory: () => null,
}));

import { useAuthStore } from "@/store/authStore";
import {
  useDmpStore,
  type DmpRecord,
  type PlanVersion,
} from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { ReviewDetail } from "./ReviewDetail";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * R-3 (Phase 6): a reviewer's decision that lands after they moved on (to
 * another plan's review, or off the review screens) names the plan it was
 * about, and doesn't take them back to the queue. Still on the plan, the
 * notice and the way back are as before.
 */

const version = (number: number, status: string): PlanVersion =>
  ({
    number,
    status,
    edit_type: "major",
    changes: [],
    snapshot: { title: "Snapshot" },
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    minor_edits: [],
  }) as unknown as PlanVersion;

const record = (id: string): DmpRecord =>
  ({
    dmp_id: id,
    title: `Plan ${id}`,
    description: "",
    status: "approved",
    plan_mode: "institutional",
    project_id: "p1",
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    updated_at: new Date("2025-01-02T00:00:00.000Z"),
    dataset_count: 0,
    contributor_count: 0,
    tasks_generated: false,
    active_version: 1,
    versions: [version(1, "approved"), version(2, "pending")],
    draft: { title: `Plan ${id}` },
    review_snapshot: { title: `Plan ${id}` },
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
const original = { ...useDmpStore.getState() };

beforeEach(async () => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  // Signed in first: a change of person starts the stores empty.
  useAuthStore.setState({
    userId: "r1",
    user: {
      user_id: "r1",
      role: "committee",
      name: "Rena",
      surname: "Review",
      email: "r@example.org",
    } as never,
  });
  useDmpStore.setState({
    dmps: [record("dmp-1"), record("dmp-2")],
    refreshDmp: vi.fn(async (id: string) =>
      useDmpStore.getState().dmps.find((d) => d.dmp_id === id),
    ),
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/review/dmp-1"]}>
          <Probe />
          <Routes>
            <Route path="/review/:dmpId" element={<ReviewDetail />} />
            <Route path="/review" element={<p>Queue</p>} />
            <Route path="/dmps" element={<p>Library</p>} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useDmpStore.setState({
    dmps: [],
    refreshDmp: original.refreshDmp,
    approveDmp: original.approveDmp,
    returnDmp: original.returnDmp,
  });
  useAuthStore.setState({ userId: null, user: null });
  vi.restoreAllMocks();
});

const approve = async () => {
  await click("Approve version 2");
  await click("Approve"); // the confirmation
};

describe("ReviewDetail: a decision landing after the reviewer moved on (R-3)", () => {
  it("control: still on the plan, says so and goes back to the queue", async () => {
    useDmpStore.setState({ approveDmp: vi.fn(async () => true) });
    await approve();
    expect(titles()).toEqual(["Version 2 approved"]);
    expect(pathname).toBe("/review");
  });

  it("approved after moving to another plan's review: named, and the reviewer stays there", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ approveDmp: vi.fn(() => done.promise) });
    await approve();
    await act(async () => go("/review/dmp-2"));
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Version 2 approved \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/review/dmp-2");
  });

  it("approved after leaving the review screens: named, and the reviewer isn't taken to the queue", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ approveDmp: vi.fn(() => done.promise) });
    await approve();
    await act(async () => go("/dmps"));
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Version 2 approved \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/dmps");
  });

  it("sent back after moving to another plan's review: named, and the reviewer stays there", async () => {
    const done = deferred<boolean>();
    useDmpStore.setState({ returnDmp: vi.fn(() => done.promise) });
    const note = document.querySelector("textarea")!;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )!.set!;
      set.call(note, "Please add a storage plan.");
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click("Send back");
    await click("Send back"); // the confirmation
    await act(async () => go("/review/dmp-2"));
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Version 2 sent back \u2014 Plan dmp-1"]);
    expect(pathname).toBe("/review/dmp-2");
  });
});
