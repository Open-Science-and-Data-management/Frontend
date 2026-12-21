import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TASK_DIRECTIONS } from "@/api/aiApi";
import { AiError } from "@/api/aiContract";
import * as aiStream from "@/api/aiStream";
import { TaskCard } from "@/components/task/TaskCard";
import { TaskFormDialog } from "@/components/task/TaskFormDialog";
import { TaskKanban } from "@/components/task/TaskKanban";
import { TaskLifecycleTag, TaskStatusBox } from "@/components/task/TaskMeta";
import { TaskReadOnlyList } from "@/components/task/TaskReadOnlyList";
import { TaskTimeline } from "@/components/task/TaskTimeline";
import { RegenerateTasksDialog } from "@/components/task/RegenerateTasksDialog";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { type Locale, translate, useLocale, useLocaleStore } from "@/i18n";
import { type DmpRecord, useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { englishDates, gregorianYears } from "@/test/dateWords";
import type { Dataset } from "@/types/dataset";
import type { Task } from "@/types/task";
import { TaskDashboard } from "./TaskDashboard";
import before_ from "./taskScreensEnglish.fixture.json";

/**
 * The task screens: My Tasks with its list, board and timeline, a task's
 * card, form and read-only row, and drafting tasks again with the AI.
 *
 * In English every word is as before (taskScreensEnglish.fixture.json,
 * recorded from the code before this change); in Thai every word of ours is
 * Thai, in the same places. What's saved, deleted, cancelled and asked of
 * the AI service is the same in both, but for the direction the person
 * picks, which is sent in the words they see.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_TASK_SCREENS_FIXTURE === "1";
const before = before_ as Record<string, string[]>;

let host: HTMLDivElement;
let root: Root;

const dialog = () => document.body.querySelector('[role="dialog"]');
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    for (const a of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    let run = "";
    const flush = () => {
      const t = run.replace(/\s+/g, " ").trim();
      if (t) out.push(`text:${t}`);
      run = "";
    };
    el.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) run += node.textContent ?? "";
      else if (node instanceof Element) {
        flush();
        walk(node);
      }
    });
    flush();
  };
  walk(dialog() ?? document.body);
  return out;
};

/** The person's own words. Nothing of the app's belongs here. */
const DATA = [
  "Reef plan",
  "Reef project",
  "Reef samples",
  "Back up raw files",
  "Use the campus server.",
  "10.5281/zenodo.9",
];
/** English left once the person's words and acronyms (AI, DOI) are out. */
const englishIn = (entry: string) => {
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of DATA) rest = rest.split(d).join(" ");
  return /[A-Za-z]{2,}/.test(rest.replace(/\b[A-Z]{2,}\b/g, " "));
};
const notThai = (entries: string[]) => entries.filter(englishIn);

const day = (d: number) => new Date(2026, 2, d, 9, 0);
const task = (over: object = {}) =>
  ({
    task_id: "t1",
    dmp_id: "dmp-1",
    title: "Back up raw files",
    lifecycle_stage: "collect",
    status: "todo",
    priority: "medium",
    progress_percent: 0,
    checklist: [],
    evidence: { type: "none" },
    generated_by: "user",
    ...over,
  }) as unknown as Task;
const dataset = (id = "d1", title = "Reef samples") =>
  ({ dataset_id: id, title }) as unknown as Dataset;
const plan = (over: object = {}, datasets = [dataset()]) =>
  ({
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Reef plan",
    status: "approved",
    plan_mode: "institutional",
    active_version: 1,
    versions: [
      { number: 1, status: "approved", snapshot: { dataset: datasets } },
    ],
    review_snapshot: { dataset: datasets },
    draft: { dataset: datasets },
    created_at: day(1),
    updated_at: day(1),
    ...over,
  }) as unknown as DmpRecord;
const project = { project_id: "p1", project_name: "Reef project" };

const load = ({
  tasks = [] as Task[],
  dmps = [plan()],
  projects = [project] as object[],
  lastActive = "dmp-1" as string | null,
} = {}) => {
  useDmpStore.setState({
    dmps,
    openDmpId: null,
    lastActiveDmpId: lastActive,
  } as never);
  useTaskStore.setState({ tasks } as never);
  useProjectStore.setState({ projects } as never);
};
const tokens = (limit: number, used: number) =>
  useQuotaStore.setState({
    quota: { limit, used, resets_at: null } as never,
    status: "ready",
  });

/** As App does: all of it is drawn again when the language changes. */
const Shell = ({ make }: { make: () => React.ReactElement }) => {
  useLocale();
  return make();
};
const show = (make: () => React.ReactElement) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={["/tasks"]}>
            <Shell make={make} />
          </MemoryRouter>
          <Toaster />
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
const type = (selector: string, value: string) =>
  act(async () => {
    const el = document.body.querySelector(selector) as
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    const proto = Object.getPrototypeOf(el);
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
const inDialog = (selector = "button") => [
  ...dialog()!.querySelectorAll<HTMLElement>(selector),
];
const drag = async (from: Element, to: Element) => {
  await act(
    async () =>
      void from.dispatchEvent(new Event("dragstart", { bubbles: true })),
  );
  await act(
    async () => void to.dispatchEvent(new Event("drop", { bubbles: true })),
  );
};

const card =
  (over: object = {}, planName?: string) =>
  () => (
    <TaskCard task={task(over)} planName={planName} onEdit={() => undefined} />
  );
/** The card's last button: delete, or cancel once work is recorded. */
const cardAction = () => [...host.querySelectorAll("button")].at(-1);
const board = (tasks: Task[]) => () => (
  <TaskKanban tasks={tasks} onEdit={() => undefined} />
);
const timeline = (tasks: Task[]) => () => (
  <TaskTimeline tasks={tasks} onEdit={() => undefined} />
);
const onOpenChange = vi.fn();
const form =
  (props: Partial<React.ComponentProps<typeof TaskFormDialog>> = {}) =>
  () => (
    <TaskFormDialog
      dmpId="dmp-1"
      open
      onOpenChange={onOpenChange}
      onSuccess={() => undefined}
      {...props}
    />
  );
const regenerate =
  (record = plan()) =>
  () => (
    <RegenerateTasksDialog plan={record} open onOpenChange={onOpenChange} />
  );
const dashboard = (view = "list") => {
  localStorage.setItem("tasks-view", view);
  return show(() => <TaskDashboard />);
};

const openFilter = () =>
  click(
    [...host.querySelectorAll("button")].find((b) =>
      /^(Filter|ตัวกรอง)/.test(b.textContent ?? ""),
    ),
  );
/** The open filter menu's buttons (drawn over the page). */
const menuButtons = () => [
  ...document.body.querySelectorAll<HTMLButtonElement>(
    "[data-radix-popper-content-wrapper] button",
  ),
];

const aiTask = (id: string, over: object = {}) =>
  task({ task_id: id, dataset_id: "d1", generated_by: "ai", ...over });
const evidence = {
  type: "url",
  ref: "10.5281/zenodo.9",
  label: "10.5281/zenodo.9",
};
const steps = [
  { item_id: "s1", label: "Back up raw files", done: true },
  { item_id: "s2", label: "Back up raw files", done: false },
];

const drafted = (titles: string[]) =>
  vi.spyOn(aiStream, "runAiAction").mockResolvedValue({
    text: "",
    proposals: [
      {
        tasks: titles.map((title) => ({
          title,
          lifecycle_stage: "collect",
          priority: "medium",
          dataset_id: "d1",
        })),
      },
    ],
    proposal: {
      tasks: titles.map((title) => ({
        title,
        lifecycle_stage: "collect",
        priority: "medium",
        dataset_id: "d1",
      })),
    },
    usage: { input_tokens: 1000, output_tokens: 200, cached_input_tokens: 0 },
  } as never);
/** The last button: what the dialog is for. */
const go = () => click(inDialog().at(-1));

const states: Record<string, () => Promise<void>> = {
  // My Tasks.
  "page, the list, one plan": async () => {
    load({ tasks: [task()] });
    await dashboard();
  },
  "page, the list, every plan": async () => {
    load({
      tasks: [task(), task({ task_id: "t2", dmp_id: "gone" })],
      dmps: [plan(), plan({ dmp_id: "dmp-2", project_id: "p9" })],
      lastActive: "none",
    });
    await dashboard();
  },
  "page, the plans to choose from": async () => {
    load({
      tasks: [task(), task({ task_id: "t2", dmp_id: "gone" })],
      dmps: [plan(), plan({ dmp_id: "dmp-2", project_id: "p9" })],
      lastActive: "none",
    });
    await dashboard();
    await openFilter();
    await click(menuButtons()[1]);
  },
  "page, the board": async () => {
    load({ tasks: [task()] });
    await dashboard("board");
  },
  "page, the timeline": async () => {
    load({ tasks: [task({ start_date: day(11), end_date: day(13) })] });
    await dashboard("timeline");
  },
  "page, the table": async () => {
    load({ tasks: [task()] });
    await dashboard("table");
  },
  "page, nothing matches": async () => {
    load({ tasks: [task({ status: "cancelled" })] });
    await dashboard();
  },
  "page, an approved plan with no tasks": async () => {
    load();
    await dashboard();
  },
  "page, a plan not approved yet": async () => {
    load({ dmps: [plan({ status: "draft", active_version: undefined })] });
    await dashboard();
  },
  "page, no tasks at all, no plan": async () => {
    load({ dmps: [], projects: [], lastActive: "none" });
    await dashboard();
  },
  "page, creating a task": async () => {
    load();
    await dashboard();
    await click(
      [...host.querySelectorAll("button")].find((b) =>
        /^(Create New Task|สร้างงานใหม่)$/.test(b.textContent ?? ""),
      ),
    );
  },

  // A task's card.
  "card, a plain one": async () => {
    load();
    await show(card({ end_date: day(25), priority: "high" }, "Reef plan"));
  },
  "card, under way": async () => {
    load();
    await show(
      card({
        status: "in_progress",
        progress_percent: 50,
        checklist: steps,
        details: "Use the campus server.",
        priority: "low",
      }),
    );
  },
  "card, evidence needed": async () => {
    load();
    await show(card({ dataset_id: "d1" }));
  },
  "card, a repository's record needed, no committee": async () => {
    load({ dmps: [plan({ plan_mode: "independent" })] });
    await show(card({ dataset_id: "d1", lifecycle_stage: "share" }));
  },
  "card, its output removed": async () => {
    load();
    await show(card({ dataset_id: "gone", evidence }));
  },
  "card, done": async () => {
    load();
    await show(card({ status: "done", evidence, lifecycle_stage: "process" }));
  },
  "card, cancelled": async () => {
    load();
    await show(card({ status: "cancelled", evidence }));
  },
  "confirm, deleting a task": async () => {
    load();
    await show(card());
    await click(cardAction());
  },
  "confirm, cancelling a task": async () => {
    load();
    await show(card({ evidence }));
    await click(cardAction());
  },
  "toast, a task closed": async () => {
    load();
    useTaskStore.setState({ completeTask: async () => true } as never);
    await show(card());
    await click(host.querySelector("button[aria-pressed]"));
  },
  "toast, the locked box pressed": async () => {
    load();
    await show(card({ dataset_id: "d1" }));
    await click(host.querySelector('span[role="img"][title]'));
  },

  // The marks every view shares.
  "marks, every status, stage": () =>
    show(() => (
      <>
        {(["todo", "in_progress", "done", "cancelled"] as const).map((s) => (
          <TaskStatusBox key={s} status={s} />
        ))}
        {(["todo", "in_progress"] as const).map((s) => (
          <TaskStatusBox key={s} status={s} blockedReason="DOI" />
        ))}
        {(["todo", "done"] as const).map((s) => (
          <TaskStatusBox key={s} status={s} onToggle={() => undefined} />
        ))}
        {(["collect", "process", "analyse", "preserve", "share"] as const).map(
          (s) => (
            <TaskLifecycleTag key={s} stage={s} />
          ),
        )}
      </>
    )),

  // The board.
  "board, empty": () => show(board([])),
  "board, with cancelled tasks": async () => {
    load();
    await show(board([task({ status: "cancelled" })]));
  },
  "toast, dropped on done without evidence": async () => {
    load();
    useTaskStore.setState({ completeTask: async () => false } as never);
    await show(board([task({ dataset_id: "d1", lifecycle_stage: "share" })]));
    await drag(
      host.querySelector("[draggable]")!,
      host.querySelector(".grid")!.children[2],
    );
  },

  // The timeline.
  "timeline, some without dates": async () => {
    await show(
      timeline([
        task({ start_date: day(11), end_date: day(18), progress_percent: 40 }),
        task({ task_id: "t2" }),
      ]),
    );
  },
  "timeline, none with dates": () => show(timeline([task()])),

  // Read only, for a reviewer.
  "read only, every status": () =>
    show(() => (
      <TaskReadOnlyList
        datasets={[dataset()]}
        tasks={[
          task({ dataset_id: "d1", end_date: day(25) }),
          task({ task_id: "t2", status: "in_progress", evidence }),
          task({ task_id: "t3", status: "done", lifecycle_stage: "share" }),
          task({ task_id: "t4", status: "cancelled" }),
        ]}
      />
    )),

  // The form.
  "form, a new task": async () => {
    load({ dmps: [plan({}, [dataset(), dataset("d2", "")])] });
    await show(form({ planName: "Reef plan" }));
  },
  "form, a new task, plan without a name": async () => {
    load();
    await show(form());
  },
  "form, not filled in": async () => {
    load();
    await show(form());
    await type("#start_date", "2026-03-20");
    await type("#end_date", "2026-03-10");
    await click(dialog()!.querySelector('button[type="submit"]'));
    // The two reasons are told one at a time: the title's first.
    await type("#title", "Back up raw files");
    await click(dialog()!.querySelector('button[type="submit"]'));
  },
  "form, without a title": async () => {
    load();
    await show(form());
    await click(dialog()!.querySelector('button[type="submit"]'));
  },
  "form, tied to an output": async () => {
    load();
    await show(form());
    await type("#dataset_id", "d1");
  },
  "form, preserving an output": async () => {
    load();
    await show(form());
    await type("#dataset_id", "d1");
    await type("#lifecycle_stage", "preserve");
  },
  "form, a task": async () => {
    load();
    await show(form({ task: task() }));
  },
  "form, a closed task": async () => {
    load();
    await show(form({ task: task({ status: "done", dataset_id: "d1" }) }));
  },

  // Drafting tasks again.
  "drafting, an output has none yet": async () => {
    load({ tasks: [task()] });
    tokens(0, 0);
    await show(regenerate());
  },
  "drafting, one to replace": async () => {
    load({ tasks: [aiTask("t1"), task({ task_id: "t2", dataset_id: "d1" })] });
    tokens(100_000, 0);
    await show(regenerate());
  },
  "drafting, several to replace, too few tokens": async () => {
    load({ tasks: [aiTask("t1"), aiTask("t2")] });
    tokens(100, 90);
    await show(regenerate());
  },
  "drafting, no outputs": async () => {
    load();
    tokens(100_000, 0);
    await show(regenerate(plan({}, [])));
  },
  "drafting toast, done": async () => {
    load({ tasks: [aiTask("t1")] });
    tokens(100_000, 0);
    drafted(["Back up raw files", "Back up raw files"]);
    useTaskStore.setState({
      replaceGeneratedTasks: async () => ({ added: 2, removed: 1, kept: 3 }),
    } as never);
    await show(regenerate());
    await go();
  },
  "drafting toast, none came back": async () => {
    load({ tasks: [aiTask("t1")] });
    tokens(100_000, 0);
    drafted([]);
    await show(regenerate());
    await go();
  },
  "drafting toast, the budget spent": async () => {
    load({ tasks: [aiTask("t1")] });
    tokens(100_000, 0);
    vi.spyOn(aiStream, "runAiAction").mockRejectedValue(
      new AiError({
        code: "quota_exceeded",
        retryable: false,
        userMessage: "spent",
      }),
    );
    await show(regenerate());
    await go();
  },
};
/** What a state shows: with a toast over a dialog, the toast's words. */
const shownIn = (state: string) => {
  if (!state.startsWith("drafting toast")) return seen();
  return useToastStore
    .getState()
    .toasts.flatMap((t) => [`text:${t.title}`, `text:${t.description}`]);
};

const real = {
  dmp: useDmpStore.getState(),
  task: useTaskStore.getState(),
  project: useProjectStore.getState(),
  quota: useQuotaStore.getState(),
};
const refresh = vi.fn(async () => undefined);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 2, 10, 12, 0) });
  localStorage.clear();
  useLocaleStore.setState({ locale: "en" });
  refresh.mockClear();
  onOpenChange.mockClear();
  useQuotaStore.setState({ refresh } as never);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState(real.dmp, true);
  useTaskStore.setState(real.task, true);
  useProjectStore.setState(real.project, true);
  useQuotaStore.setState(real.quota, true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const recorded: Record<string, string[]> = {};
describe("in English, every word as before", () => {
  for (const [state, reach] of Object.entries(states))
    it(state, async () => {
      await reach();
      if (/^(confirm|form|drafting,)/.test(state))
        expect(dialog()).not.toBeNull();
      if (/toast/.test(state))
        expect(useToastStore.getState().toasts).toHaveLength(1);
      expect(shownIn(state).length).toBeGreaterThan(0);
      if (RECORD) recorded[state] = shownIn(state);
      else expect(shownIn(state)).toEqual(before[state]);
    });
  if (RECORD)
    it("(recording)", () =>
      fs.writeFileSync(
        path.join(
          process.cwd(),
          "src/pages/tasks/taskScreensEnglish.fixture.json",
        ),
        JSON.stringify(recorded, null, 2) + "\n",
      ));
});

describe("in Thai, every word of ours in Thai, in the same places", () => {
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      const shown = shownIn(state);
      expect(notThai(shown)).toEqual([]);
      expect(shown).toHaveLength(before[state].length);
      expect(englishDates(shown)).toEqual([]);
      expect(gregorianYears(shown)).toEqual([]);
    });

    // A confirm dialog's words are put together when it's asked for
    // (accepted), so they don't follow.
    if (!/^(confirm|drafting toast)/.test(state))
      it(`${state}: follows a change of language`, async () => {
        await reach();
        act(() => useLocaleStore.getState().setLocale("th"));
        expect(notThai(seen())).toEqual([]);
        act(() => useLocaleStore.getState().setLocale("en"));
        expect(seen()).toEqual(before[state]);
      });
  }

  it("the statuses themselves, by name", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["marks, every status, stage"]();
    expect(seen()).toEqual([
      "aria-label:ยังไม่เริ่ม",
      "aria-label:กำลังทำ",
      "aria-label:เสร็จแล้ว",
      "aria-label:ยกเลิกแล้ว",
      "text:–",
      "aria-label:ยังไม่เริ่ม: DOI",
      "title:DOI",
      "aria-label:กำลังทำ: DOI",
      "title:DOI",
      "aria-label:ยังไม่เริ่ม",
      "aria-label:เสร็จแล้ว",
      ...["รวบรวม", "ประมวลผล", "วิเคราะห์", "เก็บรักษา", "เผยแพร่"].flatMap(
        (stage) => [`title:ขั้นของวงจรชีวิตข้อมูล: ${stage}`, `text:${stage}`],
      ),
    ]);
  });

  it("the browser tab's title", async () => {
    load();
    await dashboard();
    await vi.waitFor(() =>
      expect(document.title).toBe("My Tasks | DMP-Researcher"),
    );
    act(() => useLocaleStore.getState().setLocale("th"));
    await vi.waitFor(() =>
      expect(document.title).toBe("งานของฉัน | DMP-Researcher"),
    );
  });
});

describe("an empty page's reason, for a project chosen", () => {
  const choose = async () => {
    await dashboard();
    await openFilter();
    await click(menuButtons()[0]);
    await click(
      menuButtons().find((b) => b.textContent?.includes("Reef project")),
    );
  };
  for (const [name, dmps, en, th] of [
    [
      "with no plan",
      [],
      "This project has no plan yet. Upload its proposal to start one.",
      "โครงการนี้ยังไม่มีแผน อัปโหลดข้อเสนอโครงการเพื่อเริ่มแผน",
    ],
    [
      "whose plans have no tasks",
      [plan()],
      "None of this project's plans has tasks yet. They're created once a plan is approved.",
      "แผนของโครงการนี้ยังไม่มีงาน งานจะถูกสร้างเมื่อแผนได้รับอนุมัติ",
    ],
  ] as const)
    it(name, async () => {
      load({ dmps: [...dmps], lastActive: "none" });
      await choose();
      expect(host.textContent).toContain(en);
      act(() => useLocaleStore.getState().setLocale("th"));
      expect(host.textContent).toContain(th);
      expect(host.textContent).not.toContain(en);
    });
});

describe("deleting and cancelling a task", () => {
  const words = {
    "confirm, deleting a task": [
      "text:ลบงานนี้หรือไม่",
      "aria-label:ปิด",
      "text:ยังไม่มีงานที่บันทึกไว้ในงานนี้",
      "text:เก็บไว้",
      "text:ลบงาน",
    ],
    "confirm, cancelling a task": [
      "text:ยกเลิกงานนี้หรือไม่",
      "aria-label:ปิด",
      "text:มีการบันทึกงานไว้แล้ว งานนี้จึงยังอยู่บนบอร์ดพร้อมหลักฐาน โดยแสดงว่ายกเลิกแล้ว",
      "text:เก็บไว้",
      "text:ยกเลิกงาน",
    ],
  };
  for (const [state, thai] of Object.entries(words))
    it(`${state}: the whole dialog, in Thai`, async () => {
      useLocaleStore.setState({ locale: "th" });
      await states[state]();
      expect(seen()).toEqual(thai);
    });

  for (const locale of ["en", "th"] as const)
    for (const [state, acts, never] of [
      ["confirm, deleting a task", "deleteTask", "cancelTask"],
      ["confirm, cancelling a task", "cancelTask", "deleteTask"],
    ] as const)
      it(`${locale}, ${state}: only confirming does it, to that task`, async () => {
        useLocaleStore.setState({ locale });
        const spies = { deleteTask: vi.fn(), cancelTask: vi.fn() };
        useTaskStore.setState(spies as never);
        const keep = translate("task.keep");
        await states[state]();
        await click(inDialog().find((b) => b.textContent === keep));
        expect(dialog()).toBeNull();
        await click(cardAction());
        await click(dialog()!.querySelector("[aria-label]"));
        expect(dialog()).toBeNull();
        expect(spies[acts]).not.toHaveBeenCalled();
        await click(cardAction());
        await go();
        expect(dialog()).toBeNull();
        expect(spies[acts].mock.calls).toEqual([["t1"]]);
        expect(spies[never]).not.toHaveBeenCalled();
      });
});

describe("dropping on done without evidence, in a plan with no committee", () => {
  for (const [locale, why] of [
    ["en", "With no committee reviewing the plan, a plain link isn't enough."],
    ["th", "เมื่อไม่มีคณะกรรมการตรวจแผน ลิงก์ธรรมดาจึงไม่พอ"],
  ] as const)
    it(`${locale}: gives that plan's own rule`, async () => {
      useLocaleStore.setState({ locale });
      load({ dmps: [plan({ plan_mode: "independent" })] });
      useTaskStore.setState({ completeTask: async () => false } as never);
      await show(board([task({ dataset_id: "d1", lifecycle_stage: "share" })]));
      await drag(
        host.querySelector("[draggable]")!,
        host.querySelector(".grid")!.children[2],
      );
      const { toasts } = useToastStore.getState();
      expect(toasts).toHaveLength(1);
      expect(toasts[0].description).toContain(why);
    });
});

describe("the form saves the same in either language", () => {
  const submit = () => click(dialog()!.querySelector('button[type="submit"]'));
  for (const locale of ["en", "th"] as const) {
    it(`${locale}: a new task, with the values as they're stored`, async () => {
      useLocaleStore.setState({ locale });
      const addTask = vi.fn();
      load();
      useTaskStore.setState({ addTask } as never);
      await show(form());
      expect(
        [...document.querySelectorAll<HTMLOptionElement>("option")].map(
          (o) => o.value,
        ),
      ).toEqual([
        ...["low", "medium", "high"],
        ...["collect", "process", "analyse", "preserve", "share"],
        ...["", "d1"],
      ]);
      await submit();
      expect(addTask).not.toHaveBeenCalled();
      await type("#title", "Back up raw files");
      await type("#priority", "high");
      await type("#lifecycle_stage", "share");
      await submit();
      expect(addTask.mock.calls).toEqual([
        [
          {
            title: "Back up raw files",
            details: "",
            priority: "high",
            lifecycle_stage: "share",
            dataset_id: undefined,
            start_date: undefined,
            end_date: undefined,
            dmp_id: "dmp-1",
            status: "todo",
          },
        ],
      ]);
    });

    it(`${locale}: an end before the start isn't saved`, async () => {
      useLocaleStore.setState({ locale });
      const updateTask = vi.fn();
      load();
      useTaskStore.setState({ updateTask } as never);
      await show(form({ task: task() }));
      await type("#start_date", "2026-03-20");
      await type("#end_date", "2026-03-10");
      await submit();
      expect(updateTask).not.toHaveBeenCalled();
      await type("#end_date", "2026-03-21");
      await submit();
      expect(updateTask).toHaveBeenCalledTimes(1);
    });
  }
});

describe("asking the AI for tasks again", () => {
  const thaiLabels = [
    "แบ่งละเอียดขึ้น",
    "งานน้อยลง กว้างขึ้น",
    "เน้นการเก็บรักษา",
    "เน้นการเผยแพร่",
  ];
  const labels: Record<Locale, string[]> = {
    en: TASK_DIRECTIONS.map((d) => d.label),
    th: thaiLabels,
  };
  const chips = () => inDialog(".rounded-full");
  const box = () => dialog()!.querySelector("textarea")!;
  const ready = async (limit = 100_000) => {
    load({ tasks: [aiTask("t1")] });
    tokens(limit, 0);
    const ask = drafted(["Back up raw files"]);
    const replace = vi.fn(async (..._: unknown[]) => ({
      added: 1,
      removed: 1,
      kept: 0,
    }));
    useTaskStore.setState({ replaceGeneratedTasks: replace } as never);
    await show(regenerate());
    return { ask, replace };
  };

  for (const locale of ["en", "th"] as const) {
    it(`${locale}: each direction reads, fills the box and is sent in that language`, async () => {
      useLocaleStore.setState({ locale });
      const { ask, replace } = await ready();
      expect(chips().map((c) => c.textContent)).toEqual(labels[locale]);
      for (const [i, label] of labels[locale].entries()) {
        await click(chips()[i]);
        expect(box().value).toBe(label);
        await go();
        // The request's shape is the same in both; only the words differ.
        expect(ask.mock.calls[i]).toEqual([
          "dmp-1",
          "generate-tasks",
          { direction: label, dataset_ids: ["d1"] },
          { signal: undefined },
        ]);
      }
      expect(ask).toHaveBeenCalledTimes(labels[locale].length);
      expect(replace).toHaveBeenCalledTimes(labels[locale].length);
      expect(replace.mock.calls[0][0]).toBe("dmp-1");
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it(`${locale}: with no direction, none is sent; one typed goes as typed`, async () => {
      useLocaleStore.setState({ locale });
      const { ask } = await ready();
      await go();
      expect(ask.mock.calls[0][2]).toEqual({ dataset_ids: ["d1"] });
      await type("#task-direction", "Reef first ก่อน");
      await go();
      expect(ask.mock.calls[1][2]).toEqual({
        direction: "Reef first ก่อน",
        dataset_ids: ["d1"],
      });
    });

    it(`${locale}: the budget: counted by the server, only read here`, async () => {
      useLocaleStore.setState({ locale });
      await ready();
      const quota = useQuotaStore.getState().quota;
      expect((inDialog().at(-1) as HTMLButtonElement).disabled).toBe(false);
      await go();
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(useQuotaStore.getState().quota).toBe(quota);
    });

    it(`${locale}: too few tokens: can't be asked`, async () => {
      useLocaleStore.setState({ locale });
      const { ask } = await ready(100);
      expect((inDialog().at(-1) as HTMLButtonElement).disabled).toBe(true);
      await go();
      expect(ask).not.toHaveBeenCalled();
    });
  }

  it("a direction already in the box stays as picked when the language changes", async () => {
    const { ask } = await ready();
    await click(chips()[2]);
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(box().value).toBe("Focus on preservation");
    await go();
    expect(ask.mock.calls[0][2]).toMatchObject({
      direction: "Focus on preservation",
    });
  });

  it("the English is the shared list's, word for word", async () => {
    await ready();
    expect(chips().map((c) => [c.textContent, c.title])).toEqual(
      TASK_DIRECTIONS.map((d) => [d.label, d.hint]),
    );
  });

  it("the budget spent: title and reason both in Thai, nothing saved", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["drafting toast, the budget spent"]();
    expect(shownIn("drafting toast")).toEqual([
      "text:สร้างงานใหม่ไม่สำเร็จ",
      `text:${translate("error.quotaSpent")}`,
    ]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
