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
import * as aiResults from "@/api/aiResults";
import { ExportPanel } from "@/components/dmp/ExportPanel";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { useDmpStore, type DmpRecord, type PlanVersion } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { useTaskStore } from "@/store/taskStore";
import { Status } from "./Status";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * F5 layer 2, step 4: the status screen works for the plan in its URL. It
 * stays mounted when the URL moves to another plan's status, so a task run
 * started for A must finish as A's.
 */

const version = (dmpId: string): PlanVersion =>
  ({
    number: 1,
    status: "approved",
    edit_type: "major",
    changes: [],
    snapshot: { title: `Plan ${dmpId}`, dataset: [{ dataset_id: `${dmpId}-d1`, title: "Survey" }] },
    created_at: new Date("2025-01-01T00:00:00.000Z"),
    minor_edits: [],
  }) as unknown as PlanVersion;

const record = (dmpId: string): DmpRecord => ({
  dmp_id: dmpId,
  title: `Plan ${dmpId}`,
  description: "",
  status: "approved",
  created_at: new Date("2025-01-01T00:00:00.000Z"),
  updated_at: new Date("2025-01-02T00:00:00.000Z"),
  dataset_count: 1,
  contributor_count: 0,
  tasks_generated: false,
  active_version: 1,
  versions: [version(dmpId)],
  draft: { title: `Plan ${dmpId}` },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

let container: HTMLDivElement;
let root: Root;
/** The router as the test drives it: where it is, and a way to move. */
let go: NavigateFunction;
let pathname = "";
const Probe = () => {
  go = useNavigate();
  pathname = useLocation().pathname;
  return null;
};
const text = () => document.body.textContent ?? "";
const button = (name: string) =>
  [...document.body.querySelectorAll("button")].filter((b) => b.textContent?.trim() === name).at(-1)!;

/** Opens plan `id` in the editor, as PlanRoute would for its URL. */
const holdInEditor = (id: string) =>
  useDmpStore.setState({ openDmpId: id, draft: { title: `Plan ${id}` }, status: "approved" });

const render = async (path: string) => {
  await act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[path]}>
            <Probe />
            <Routes>
              <Route path="/dmp/:dmpId/status" element={<Status />} />
              <Route path="/dmp/:dmpId/export" element={<ExportPanel />} />
              <Route path="/tasks" element={<p>Task board</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
};

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useDmpStore.setState({ dmps: [record("dmp-1"), record("dmp-2")], tasksGenerated: false });
  useQuotaStore.setState({ hasTokensFor: () => true, tokensLeft: () => 1_000_000 } as never);
  useTaskStore.setState({ tasks: [], loadForPlans: vi.fn(async () => undefined) } as never);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useDmpStore.setState({ openDmpId: null, dmps: [] });
  vi.restoreAllMocks();
});

describe("Status: generating tasks (F5 layer 2)", () => {
  type Drafted = Awaited<ReturnType<typeof aiResults.draftTasks>>;
  const drafted: Drafted = {
    tasks: [{ title: "Back up the survey", lifecycle_stage: "collect", priority: "medium" }] as Drafted["tasks"],
    result: { usage: { input_tokens: 1, output_tokens: 1, cached_input_tokens: 0 } } as Drafted["result"],
  };

  const startGenerating = async () => {
    await act(async () => button("Generate tasks").click());
    await act(async () => button("Generate tasks").click()); // the confirm dialog
  };

  it("drafts for the plan in the URL and goes to the board (control)", async () => {
    holdInEditor("dmp-1");
    vi.spyOn(aiResults, "draftTasks").mockResolvedValue(drafted);
    const add = vi.fn(async () => true);
    useTaskStore.setState({ addGeneratedTasks: add } as never);
    await render("/dmp/dmp-1/status");
    await startGenerating();
    await vi.waitFor(() => expect(pathname).toBe("/tasks"));
    expect(aiResults.draftTasks).toHaveBeenCalledWith("dmp-1", expect.anything());
    expect(add).toHaveBeenCalledWith("dmp-1", drafted.tasks);
  });

  it("a run for A finishing after the URL moved to B: saved to A, shown on neither, no jump to the board", async () => {
    holdInEditor("dmp-1");
    const run = deferred<Drafted>();
    vi.spyOn(aiResults, "draftTasks").mockReturnValueOnce(run.promise);
    const add = vi.fn(async () => true);
    useTaskStore.setState({ addGeneratedTasks: add } as never);
    await render("/dmp/dmp-1/status");
    await startGenerating();
    expect(text()).toContain("Generating tasks…");

    // The same screen, now for B.
    holdInEditor("dmp-2");
    await act(async () => go("/dmp/dmp-2/status"));
    expect(text()).not.toContain("Generating tasks…");

    await act(async () => run.resolve(drafted));
    await vi.waitFor(() => expect(add).toHaveBeenCalled());
    expect(add).toHaveBeenCalledWith("dmp-1", drafted.tasks);
    expect(useDmpStore.getState().dmps.find((d) => d.dmp_id === "dmp-1")?.tasks_generated).toBe(true);
    expect(useDmpStore.getState().dmps.find((d) => d.dmp_id === "dmp-2")?.tasks_generated).toBe(false);
    expect(pathname).toBe("/dmp/dmp-2/status");
    expect(text()).not.toContain("Generating tasks…");
  });
});

describe("Status: notices after the person moved on (Phase 4)", () => {
  type Drafted = Awaited<ReturnType<typeof aiResults.draftTasks>>;
  const drafted: Drafted = {
    tasks: [{ title: "Back up the survey", lifecycle_stage: "collect", priority: "medium" }] as Drafted["tasks"],
    result: { usage: { input_tokens: 1, output_tokens: 1, cached_input_tokens: 0 } } as Drafted["result"],
  };
  const titles = () => useToastStore.getState().toasts.map((t) => t.title);
  const original = useDmpStore.getState().finalize;
  const self = (id: string, extra: Partial<DmpRecord> = {}) =>
    ({ ...record(id), plan_mode: "independent", ...extra }) as DmpRecord;
  const moveToB = (status: "approved" | "draft") =>
    act(async () => {
      useDmpStore.setState({ openDmpId: "dmp-2", draft: { title: "Plan dmp-2" }, status });
      go("/dmp/dmp-2/status");
    });

  beforeEach(() => useToastStore.setState({ toasts: [] }));
  afterEach(() => useDmpStore.setState({ finalize: original }));

  it("control: tasks generated for the plan still open say so as before", async () => {
    holdInEditor("dmp-1");
    vi.spyOn(aiResults, "draftTasks").mockResolvedValue(drafted);
    useTaskStore.setState({ addGeneratedTasks: vi.fn(async () => true) } as never);
    await render("/dmp/dmp-1/status");
    await act(async () => button("Generate tasks").click());
    await act(async () => button("Generate tasks").click());
    await vi.waitFor(() => expect(titles()).toEqual(["1 tasks generated"]));
  });

  it("tasks generated for A after moving to B: named", async () => {
    holdInEditor("dmp-1");
    const run = deferred<Drafted>();
    vi.spyOn(aiResults, "draftTasks").mockReturnValueOnce(run.promise);
    const add = vi.fn(async () => true);
    useTaskStore.setState({ addGeneratedTasks: add } as never);
    await render("/dmp/dmp-1/status");
    await act(async () => button("Generate tasks").click());
    await act(async () => button("Generate tasks").click());
    await moveToB("approved");
    await act(async () => run.resolve(drafted));
    await vi.waitFor(() => expect(add).toHaveBeenCalled());
    await vi.waitFor(() => expect(titles()).toEqual(["1 tasks generated \u2014 Plan dmp-1"]));
  });

  it("plan finalized after moving to B: named", async () => {
    useDmpStore.setState({ dmps: [self("dmp-1", { status: "draft" }), self("dmp-2", { status: "draft" })] });
    useDmpStore.setState({ openDmpId: "dmp-1", draft: { title: "Plan dmp-1" }, status: "draft" });
    const done = deferred<boolean>();
    useDmpStore.setState({ finalize: vi.fn(() => done.promise) });
    await render("/dmp/dmp-1/status");
    await act(async () => button("Finalize plan").click());
    await moveToB("draft");
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Plan finalized \u2014 Plan dmp-1"]);
  });

  it("a revision finalized after moving to B: named", async () => {
    const withRevision = (id: string) =>
      self(id, {
        active_version: 1,
        versions: [version(id), { ...version(id), number: 2, status: "pending" } as PlanVersion],
      });
    useDmpStore.setState({ dmps: [withRevision("dmp-1"), withRevision("dmp-2")] });
    holdInEditor("dmp-1");
    const done = deferred<boolean>();
    useDmpStore.setState({ finalize: vi.fn(() => done.promise) });
    await render("/dmp/dmp-1/status");
    await act(async () => button("Finalize version 2").click());
    await moveToB("approved");
    await act(async () => done.resolve(true));
    expect(titles()).toEqual(["Version 2 is now in force \u2014 Plan dmp-1"]);
  });
});

describe("ExportPanel: the plan in the URL (F5 layer 2)", () => {
  /** A draft complete enough to export. */
  const exportable = {
    project_id: "proj-1",
    title: "Rice Genomics DMP",
    description: "Sequencing of local cultivars.",
    language: "eng",
    begin_date: new Date("2026-01-01T00:00:00.000Z"),
    end_date: new Date("2026-12-31T00:00:00.000Z"),
    ethical_issues_exist: false,
    contributor: [
      { contributor_id: "c1", name: "Aran", surname: "Suwannachot", role: "Principal Investigator", email: "aran@example.edu", is_contact: true },
    ],
    cost: [],
    dataset: [
      {
        dataset_id: "ds-1", type: "raw", title: "Sequence reads", status: "planned", access: "shared",
        personal_data: "no", sensitive_data: "no", protection_level: "Protected A",
        security_classification_level: "restricted", keyword: ["rice"], domain: "life_sciences",
        domain_metadata: { organism: "Oryza sativa" }, preservation: { doi_requested: false },
        distribution: [], schema_fields: [],
      },
    ],
    schema_version: "v3.0",
  } as never;

  const exportButtons = () =>
    [...document.body.querySelectorAll("button")].filter((b) => /JSON|Export|maDMP|RDA/i.test(b.textContent ?? ""));

  const inEditor = (id: string) =>
    useDmpStore.setState({
      openDmpId: id,
      draft: exportable,
      status: "draft",
      dmps: [{ ...record("dmp-1"), status: "draft", active_version: undefined, versions: [] }, { ...record("dmp-2"), status: "draft", active_version: undefined, versions: [] }],
    });

  it("exports the plan in the URL when the editor holds it (control)", async () => {
    inEditor("dmp-1");
    await render("/dmp/dmp-1/export");
    expect(exportButtons().length).toBeGreaterThan(0);
    for (const b of exportButtons()) expect(b.disabled).toBe(false);
  });

  it("won't export another plan's draft as this one", async () => {
    inEditor("dmp-2");
    await render("/dmp/dmp-1/export");
    expect(exportButtons().length).toBeGreaterThan(0);
    for (const b of exportButtons()) expect(b.disabled).toBe(true);
  });
});
