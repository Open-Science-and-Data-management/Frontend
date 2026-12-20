import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as aiResults from "@/api/aiResults";
import * as aiErrors from "@/store/aiErrors";
import { tasksApi } from "@/api/tasksApi";
import { useAuthStore } from "@/store/authStore";
import type { DmpRecord, PlanVersion } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { RegenerateTasksDialog } from "./RegenerateTasksDialog";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Phase 6: tasks regenerated for u1 and saved after u2 signed in on the tab
 * aren't announced to u2, and the dialog isn't closed as if it worked.
 */

const plan = {
  dmp_id: "dmp-1",
  title: "Plan dmp-1",
  status: "approved",
  active_version: 1,
  versions: [
    {
      number: 1,
      status: "approved",
      snapshot: { dataset: [{ dataset_id: "d1", title: "Survey" }] },
    } as unknown as PlanVersion,
  ],
} as unknown as DmpRecord;

// The output already has an untouched AI task, so this run replaces it.
const existing = {
  task_id: "t1",
  dmp_id: "dmp-1",
  dataset_id: "d1",
  title: "Old task",
  generated_by: "ai",
  status: "todo",
  progress_percent: 0,
  evidence: { type: "none" },
  checklist: [],
} as never;

type Drafted = Awaited<ReturnType<typeof aiResults.draftTasks>>;
const drafted: Drafted = {
  tasks: [
    {
      title: "Back up the survey",
      lifecycle_stage: "collect",
      priority: "medium",
    },
  ] as Drafted["tasks"],
  result: {
    usage: { input_tokens: 1, output_tokens: 1, cached_input_tokens: 0 },
  } as Drafted["result"],
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const signIn = (userId: string | null) =>
  useAuthStore.setState({
    userId,
    user: userId ? ({ user_id: userId, role: "researcher" } as never) : null,
  });
const titles = () => useToastStore.getState().toasts.map((t) => t.title);
const button = (name: string) =>
  [...document.body.querySelectorAll("button")]
    .filter((b) => b.textContent?.trim() === name)
    .at(-1)!;

let container: HTMLDivElement;
let root: Root;
let onOpenChange: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  localStorage.clear();
  signIn("u1");
  useToastStore.setState({ toasts: [] });
  useTaskStore.setState({ tasks: [existing] });
  vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
  useQuotaStore.setState({
    hasTokensFor: () => true,
    tokensLeft: () => 1_000_000,
  } as never);
  vi.spyOn(aiResults, "draftTasks").mockResolvedValue(drafted);
  onOpenChange = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <RegenerateTasksDialog plan={plan} open onOpenChange={onOpenChange} />,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  signIn(null);
  vi.restoreAllMocks();
});

describe("RegenerateTasksDialog: saved after another person signed in (Phase 6)", () => {
  it("control: saved for the same person, it's announced and the dialog closes", async () => {
    vi.spyOn(tasksApi, "createGenerated").mockResolvedValueOnce({
      added: 1,
      removed: 1,
      kept: 0,
    } as never);
    vi.spyOn(tasksApi, "list").mockResolvedValue([]);
    await act(async () => button("Regenerate").click());
    await vi.waitFor(() => expect(titles()).toEqual(["1 tasks generated"]));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("u1's tasks saved after u2 signed in: no success for u2, and the dialog isn't closed as if it worked", async () => {
    const made = deferred<unknown>();
    vi.spyOn(tasksApi, "createGenerated").mockReturnValueOnce(
      made.promise as never,
    );
    vi.spyOn(tasksApi, "list").mockResolvedValue([]);
    await act(async () => button("Regenerate").click());
    await vi.waitFor(() => expect(tasksApi.createGenerated).toHaveBeenCalled());

    act(() => {
      signIn(null);
      signIn("u2");
    });
    await act(async () => made.resolve({ added: 1, removed: 1, kept: 0 }));

    expect(titles().filter((t) => t.includes("tasks generated"))).toEqual([]);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(tasksApi.list).not.toHaveBeenCalled();
  });
});

describe("RegenerateTasksDialog: u2 signing in while u1's tasks are being drafted (Phase 7)", () => {
  const none: Drafted = { ...drafted, tasks: [] };
  const drafting = () => {
    let resolve!: (value: Drafted) => void;
    let reject!: (err: unknown) => void;
    const promise = new Promise<Drafted>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
  /** The quota as whoever is signed in now would see it refreshed. */
  const watchQuota = () => {
    const refresh = vi.fn(async () => undefined);
    useQuotaStore.setState({ refresh } as never);
    return refresh;
  };
  const switchToU2 = () =>
    act(() => {
      signIn(null);
      signIn("u2");
    });

  let ai: ReturnType<typeof drafting>;
  beforeEach(async () => {
    ai = drafting();
    vi.mocked(aiResults.draftTasks).mockReset().mockReturnValueOnce(ai.promise);
    vi.spyOn(tasksApi, "createGenerated").mockResolvedValue({
      added: 1,
      removed: 1,
      kept: 0,
    } as never);
    vi.spyOn(tasksApi, "list").mockResolvedValue([]);
    vi.spyOn(aiErrors, "reportAiError");
    await act(async () => button("Regenerate").click());
    expect(aiResults.draftTasks).toHaveBeenCalled();
  });

  it("control: drafted for the same person, saved, announced, closed, quota refreshed", async () => {
    const refresh = watchQuota();
    await act(async () => ai.resolve(drafted));
    await vi.waitFor(() => expect(titles()).toEqual(["1 tasks generated"]));
    expect(tasksApi.createGenerated).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(refresh).toHaveBeenCalled();
  });

  it("control: the AI failing for the same person is reported and the quota refreshed", async () => {
    const refresh = watchQuota();
    await act(async () => ai.reject(new Error("AI down")));
    expect(aiErrors.reportAiError).toHaveBeenCalled();
    expect(titles()).not.toEqual([]);
    expect(refresh).toHaveBeenCalled();
  });

  it("control: nothing drafted for the same person says so", async () => {
    await act(async () => ai.resolve(none));
    expect(titles()).toEqual(["No tasks came back"]);
  });

  it("drafted after u2 signed in: nothing saved, announced, closed or refreshed in u2's name", async () => {
    await switchToU2();
    const refresh = watchQuota();
    await act(async () => ai.resolve(drafted));

    expect(tasksApi.createGenerated).not.toHaveBeenCalled();
    expect(titles()).toEqual([]);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("the AI failing after u2 signed in: no error shown or reported to u2, no quota refresh", async () => {
    await switchToU2();
    const refresh = watchQuota();
    await act(async () => ai.reject(new Error("AI down")));

    expect(aiErrors.reportAiError).not.toHaveBeenCalled();
    expect(titles()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("nothing drafted after u2 signed in: no 'No tasks came back' for u2", async () => {
    await switchToU2();
    const refresh = watchQuota();
    await act(async () => ai.resolve(none));

    expect(titles()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("the Regenerate button isn't left busy after u2 signed in", async () => {
    await switchToU2();
    await act(async () => ai.resolve(drafted));
    expect(button("Regenerate").disabled).toBe(false);
  });
});
