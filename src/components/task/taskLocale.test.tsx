import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { TaskEvidence } from "@/components/task/TaskEvidence";
import {
  TaskFilters,
  useTaskFilters,
  type SortKey,
} from "@/components/task/TaskFilters";
import { TaskTable } from "@/components/task/TaskTable";
import {
  REQUIREMENT_COPY,
  requirementHint,
  type EvidenceRequirement,
} from "@/config/task-evidence";
import {
  requirementHintMessage,
  requirementMessages,
} from "@/components/task/requirementMessages";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";
import * as aiResults from "@/api/aiResults";
import { AiError } from "@/api/aiContract";
import * as aiErrors from "@/store/aiErrors";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import type { Task } from "@/types/task";
import englishBefore from "./taskEnglish.fixture.json";
import { englishDates, gregorianYears, thaiDates } from "@/test/dateWords";

/**
 * Task localization (TaskTable, TaskFilters, TaskEvidence). The English the
 * three showed before was recorded from the code before this change
 * (taskEnglish.fixture.json, every text, aria-label, title and placeholder
 * in each state, menus open); in English it must stay word for word. In
 * Thai, every word of theirs is Thai: what stays as it is is the person's
 * own data, numbers, and dates (date formatting is a later, separate step).
 * Notices are messages; what is saved or sent doesn't change.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_TASK_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;

const day = (d: string) => new Date(`${d}T00:00:00`);
const tasks: Record<string, Task> = {
  open: {
    task_id: "t1",
    dmp_id: "dmp-1",
    dataset_id: "ds1",
    title: "Collect sensor data",
    lifecycle_stage: "collect",
    priority: "high",
    status: "in_progress",
    start_date: day("2026-01-05"),
    end_date: day("2026-02-10"),
    progress_percent: 50,
    checklist: [
      { item_id: "i1", label: "Calibrate sensors", done: true },
      { item_id: "i2", label: "Export readings", done: false },
    ],
    evidence: { type: "none" },
    generated_by: "user",
  },
  bare: {
    task_id: "t2",
    dmp_id: "dmp-1",
    title: "Write data dictionary",
    lifecycle_stage: "process",
    priority: "low",
    status: "todo",
    progress_percent: 0,
    checklist: [],
    evidence: { type: "none" },
    generated_by: "user",
  },
  closed: {
    task_id: "t3",
    dmp_id: "dmp-1",
    dataset_id: "ds1",
    title: "Deposit the dataset",
    lifecycle_stage: "share",
    priority: "medium",
    status: "done",
    progress_percent: 100,
    checklist: [{ item_id: "i3", label: "Upload files", done: true }],
    evidence: {
      type: "url",
      ref: "10.5281/zenodo.123",
      label: "10.5281/zenodo.123",
    },
    completed_by: "u1",
    completed_at: day("2026-03-01"),
    generated_by: "user",
  },
  linked: {
    task_id: "t4",
    dmp_id: "dmp-1",
    dataset_id: "ds1",
    title: "Preserve raw files",
    lifecycle_stage: "preserve",
    priority: "medium",
    status: "in_progress",
    progress_percent: 0,
    checklist: [],
    evidence: {
      type: "url",
      ref: "https://example.org/files",
      label: "https://example.org/files",
    },
    generated_by: "user",
  },
} as unknown as Record<string, Task>;

/** The person's own data, numbers and dates: shown as they are in any language. */
const DATA = [
  ...Object.values(tasks).flatMap((t) => [
    t.title,
    ...(t.checklist ?? []).map((i) => i.label),
    ...(t.evidence.ref ? [t.evidence.ref] : []),
  ]),
  "Plan A",
  "Project 1",
  '"sensor"',
  "sensor",
];
const MONTHS = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;
/**
 * Pieces drawn by shared parts outside this batch, named so they can't hide
 * anything else: the confirm dialog's close button, and the status word the
 * shared status box puts before the reason a task can't be closed yet (the
 * reason itself is this batch's, and is checked).
 */
const OUTSIDE: [RegExp, string][] = [
  [/^aria-label:Close$/, "confirm-dialog.tsx"],
  [
    /^aria-label:(To Do|In Progress|Done|Cancelled): /,
    "TaskMeta.tsx (TaskStatusBox)",
  ],
];
/**
 * English words left in an entry once the person's own data, dates
 * (formatting them is a later step) and acronyms such as DOI, URL and AI are
 * taken out.
 */
const englishIn = (entry: string) => {
  let rest = entry;
  for (const [pattern] of OUTSIDE) rest = rest.replace(pattern, "");
  rest = rest.slice(rest.indexOf(":") + 1);
  for (const d of [...DATA].sort((x, y) => y.length - x.length))
    rest = rest.split(d).join(" ");
  rest = rest.replace(MONTHS, " ").replace(/\b[A-Z]{2,}\b/g, " ");
  return /[A-Za-z]{2,}/.test(rest);
};
const notThai = (entries: string[]) => entries.filter(englishIn);

let host: HTMLDivElement;
let root: Root;

/**
 * Every text, aria-label, title and placeholder on the page, menus
 * included. An element's own text is read as one piece (its text nodes
 * joined), as a person reads it: "Count 2" whether written as one string or
 * as words and a number.
 */
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
    for (const a of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    // Runs of text between child elements, each read as one piece.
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
  walk(document.body);
  return out;
};

const render = (ui: React.ReactElement) =>
  act(async () => root.render(<ConfirmProvider>{ui}</ConfirmProvider>));
const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
/** The menu opened last (one still closing may linger before it). */
const popover = () =>
  [...document.querySelectorAll("[data-radix-popper-content-wrapper]")].at(-1);
const popoverButtons = () => [...(popover()?.querySelectorAll("button") ?? [])];

const FiltersHarness: React.FC<{
  applied?: boolean;
}> = ({ applied }) => {
  const filters = useTaskFilters(Object.values(tasks));
  const [plan, setPlan] = React.useState(applied ? "dmp-1" : "all");
  const [project, setProject] = React.useState(applied ? "p1" : "all");
  React.useEffect(() => {
    if (!applied) return;
    filters.setQuery("sensor");
    filters.setPriority("high");
    filters.setStage("collect");
    filters.setStatus("done");
    filters.setSort("due" as SortKey);
    filters.setDescending(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <TaskFilters
      {...filters}
      total={4}
      plan={{
        value: plan,
        onChange: setPlan,
        options: [{ dmp_id: "dmp-1", title: "Plan A", count: 4 }],
        totalCount: 4,
      }}
      project={{
        value: project,
        onChange: setProject,
        options: [{ project_id: "p1", name: "Project 1", count: 4 }],
        totalCount: 4,
      }}
    />
  );
};

const table = (extra: Partial<React.ComponentProps<typeof TaskTable>> = {}) => (
  <TaskTable
    tasks={[tasks.open, tasks.bare]}
    planLabel={() => "Plan A"}
    onEdit={() => {}}
    onCreate={() => {}}
    sort="due"
    onSortChange={() => {}}
    descending
    onDescendingChange={() => {}}
    {...extra}
  />
);
const rowOf = (title: string) =>
  [...host.querySelectorAll("tbody tr")].find((r) =>
    r.textContent?.includes(title),
  )!;

/** Each state shown, as it's reached. */
const states: Record<string, () => Promise<void>> = {
  "filters, nothing applied": () => render(<FiltersHarness />),
  "filters, everything applied": () => render(<FiltersHarness applied />),
  "filters, the filter menu": async () => {
    await render(<FiltersHarness applied />);
    await click(
      host.querySelectorAll(
        '[data-testid="task-toolbar"] > div:first-child button',
      )[0],
    );
  },
  "filters, narrowing by status": async () => {
    await render(<FiltersHarness applied />);
    await click(
      host.querySelectorAll(
        '[data-testid="task-toolbar"] > div:first-child button',
      )[0],
    );
    await click(popoverButtons().at(-1));
  },
  "filters, narrowing by priority": async () => {
    await render(<FiltersHarness applied />);
    await click(
      host.querySelectorAll(
        '[data-testid="task-toolbar"] > div:first-child button',
      )[0],
    );
    await click(popoverButtons()[2]);
  },
  "filters, the sort menu": async () => {
    await render(<FiltersHarness applied />);
    await click(
      host.querySelectorAll(
        '[data-testid="task-toolbar"] > div:first-child button',
      )[1],
    );
  },
  "filters, searching": async () => {
    await render(<FiltersHarness />);
    await click(host.querySelector('[data-testid="task-toolbar"] button'));
  },
  table: () => render(table()),
  "table, a row's actions": async () => {
    await render(table());
    await click(
      rowOf("Write data dictionary").querySelector("td:last-child button"),
    );
  },
  "table, a closed row's actions": async () => {
    await render(table({ tasks: [tasks.closed] }));
    await click(
      rowOf("Deposit the dataset").querySelector("td:last-child button"),
    );
  },
  "table, properties": async () => {
    await render(table());
    await click(host.querySelector("thead th:last-child button"));
  },
  "table, dates": async () => {
    await render(table());
    await click(
      rowOf("Collect sensor data")
        .querySelectorAll("td")[5]
        .querySelector("button"),
    );
  },
  "table, stage": async () => {
    await render(table());
    await click(
      rowOf("Collect sensor data")
        .querySelectorAll("td")[3]
        .querySelector("button"),
    );
  },
  "table, priority": async () => {
    await render(table());
    await click(
      rowOf("Collect sensor data")
        .querySelectorAll("td")[4]
        .querySelector("button"),
    );
  },
  "table, renaming": async () => {
    await render(table());
    await click(
      rowOf("Collect sensor data")
        .querySelectorAll("td")[1]
        .querySelector("button"),
    );
  },
  "table, deleting": async () => {
    await render(table());
    await click(
      rowOf("Write data dictionary").querySelector("td:last-child button"),
    );
    await click(popoverButtons().at(-1));
  },
  "table, sorted ascending without plan column": () =>
    render(
      table({
        planLabel: undefined,
        onCreate: undefined,
        descending: false,
        sort: "title",
      }),
    ),
  "evidence, open": () => render(<TaskEvidence task={tasks.open} />),
  "evidence, a link awaiting the repository": () =>
    render(<TaskEvidence task={tasks.linked} />),
  "evidence, closed": () => render(<TaskEvidence task={tasks.closed} />),
  "evidence, no steps": () => render(<TaskEvidence task={tasks.bare} />),
  "evidence, renaming a step": async () => {
    await render(<TaskEvidence task={tasks.open} />);
    await click(
      [...host.querySelectorAll("button")].find(
        (b) => b.textContent === "Calibrate sensors",
      ),
    );
  },
};

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useToastStore.setState({ toasts: [] });
  useAuthStore.setState({
    userId: "u1",
    user: { user_id: "u1", name: "Aran", surname: "Chai" },
  } as never);
  useProjectStore.setState({
    projects: [{ project_id: "p1", project_name: "Project 1" }],
    users: [],
  } as never);
  useDmpStore.setState({
    dmps: [{ dmp_id: "dmp-1", project_id: "p1" }],
    datasetExists: () => true,
  } as never);
  useQuotaStore.setState({ hasTokensFor: () => true } as never);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

describe("in English, every word as before", () => {
  const recorded: Record<string, string[]> = {};
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      await reach();
      const now = seen();
      if (RECORD) recorded[state] = now;
      else
        expect(now).toEqual((englishBefore as Record<string, string[]>)[state]);
    });
  }
  if (RECORD)
    it("records the English", () => {
      expect(Object.keys(recorded)).toHaveLength(Object.keys(states).length);
      fs.writeFileSync(
        path.join(
          process.cwd(),
          "src/components/task/taskEnglish.fixture.json",
        ),
        JSON.stringify(recorded, null, 1) + "\n",
      );
    });
});

describe("in Thai, every word of theirs in Thai", () => {
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      const english = (englishBefore as Record<string, string[]>)[state] ?? [];
      expect(notThai(seen())).toEqual([]);
      // And the same places carry words: nothing went missing.
      expect(seen().length).toBe(english.length);
    });
  }

  it("follows a change of language while it shows", async () => {
    await render(table());
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
    act(() => useLocaleStore.getState().setLocale("en"));
    expect(seen()).toEqual((englishBefore as Record<string, string[]>).table);
  });
});

describe("what's saved and sent doesn't change", () => {
  const pick = async (column: number, labels: string[], index: number) => {
    const cells = rowOf("Collect sensor data").querySelectorAll("td");
    await click(cells[column].querySelector("button"));
    expect(popoverButtons().map((b) => b.textContent)).toEqual(labels);
    await click(popoverButtons()[index]);
  };

  it("stage: the same value set, in Thai", async () => {
    const updateTask = vi.fn();
    useTaskStore.setState({ updateTask } as never);
    useLocaleStore.setState({ locale: "th" });
    await render(table());
    await pick(
      3,
      ["collect", "process", "analyse", "preserve", "share"].map((s) =>
        translate(`task.stage.${s}` as MessageKey),
      ),
      4,
    );
    expect(updateTask).toHaveBeenLastCalledWith("t1", {
      lifecycle_stage: "share",
    });
  });

  it("priority: the same value set, in Thai", async () => {
    const updateTask = vi.fn();
    useTaskStore.setState({ updateTask } as never);
    useLocaleStore.setState({ locale: "th" });
    await render(table());
    await pick(
      4,
      [
        translate("task.priority.low"),
        translate("task.priority.medium"),
        translate("task.priority.high"),
      ],
      0,
    );
    expect(updateTask).toHaveBeenLastCalledWith("t1", { priority: "low" });
  });

  it("the requirement words: in English the same as the shared rules give", () => {
    for (const requirement of Object.keys(
      REQUIREMENT_COPY,
    ) as EvidenceRequirement[]) {
      const copy = REQUIREMENT_COPY[requirement];
      expect(translate(requirementMessages[requirement].label.key)).toBe(
        copy.label,
      );
      expect(translate(requirementMessages[requirement].hint.key)).toBe(
        copy.hint,
      );
      for (const mode of ["institutional", "independent"] as const) {
        const hint = requirementHintMessage(requirement, mode);
        expect(translate(hint.key)).toBe(requirementHint(requirement, mode));
      }
    }
  });

  it("the reason a row can't be ticked: in the chosen language, by the plan's own rule", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render(table());
    const box = rowOf("Collect sensor data").querySelector(
      'td:first-child [role="img"]',
    )!;
    expect(box.getAttribute("title")).toBe(
      translate("task.requirement.evidence_linked.hint"),
    );
    expect(box.getAttribute("title")).toMatch(THAI);
  });
});

describe("the reason a row can't be ticked, in an independent plan", () => {
  it("says the plan's own rule, in both languages", async () => {
    useDmpStore.setState({
      dmps: [{ dmp_id: "dmp-1", project_id: "p1", plan_mode: "independent" }],
    } as never);
    await render(table({ tasks: [tasks.linked] }));
    const box = () =>
      rowOf("Preserve raw files").querySelector('td:first-child [role="img"]')!;
    expect(box().getAttribute("title")).toBe(
      "Closing this needs the DOI the repository issued. With no committee reviewing the plan, a plain link isn't enough.",
    );
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(box().getAttribute("title")).toBe(
      translate("task.requirement.system_verified.independentHint"),
    );
    expect(box().getAttribute("title")).toMatch(THAI);
  });
});

describe("notices are messages", () => {
  it("closing a task from the table", async () => {
    useTaskStore.setState({ completeTask: vi.fn(async () => true) } as never);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render(table());
    await click(
      rowOf("Write data dictionary").querySelector("td:first-child button"),
    );
    expect(toast.mock.calls).toEqual([
      [{ title: { key: "task.closed" }, description: "Write data dictionary" }],
    ]);
    expect(useToastStore.getState().toasts[0].title).toBe("Task closed");
  });

  it("a date that ends before it starts: refused, as before, in words of the chosen language", async () => {
    const updateTask = vi.fn();
    useTaskStore.setState({ updateTask } as never);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render(table());
    await click(
      rowOf("Collect sensor data")
        .querySelectorAll("td")[5]
        .querySelector("button"),
    );
    const end = popover()!.querySelectorAll("input")[1] as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(end, "2026-01-01");
      end.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(updateTask).not.toHaveBeenCalled();
    expect(toast.mock.calls).toEqual([
      [
        {
          title: { key: "task.datesBackwards" },
          description: { key: "task.datesBackwardsHint" },
          variant: "destructive",
        },
      ],
    ]);
    expect(
      useToastStore.getState().toasts.map((t) => [t.title, t.description]),
    ).toEqual([["That ends before it starts", "Move the other date first."]]);
  });

  it("closing from the evidence panel, and evidence still needed", async () => {
    const completeTask = vi.fn(async () => true);
    useTaskStore.setState({ completeTask } as never);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render(<TaskEvidence task={tasks.linked} />);
    const done = () =>
      [...host.querySelectorAll("button")].find((b) =>
        b.className.includes("w-full"),
      )!;
    await click(done());
    completeTask.mockResolvedValueOnce(false);
    await click(done());
    expect(toast.mock.calls).toEqual([
      [{ title: { key: "task.closed" }, description: "Preserve raw files" }],
      [
        {
          title: { key: "task.evidenceNeeded" },
          description: { key: "task.requirement.system_verified.hint" },
          variant: "destructive",
        },
      ],
    ]);
    expect(useToastStore.getState().toasts.map((t) => t.title)).toEqual([
      "Task closed",
      "Evidence needed first",
    ]);
  });

  it("a file attached, and none to attach to", async () => {
    const uploadFile = vi.fn(async () => ({
      file_id: "f1",
      filename: "readings.csv",
    }));
    useProjectStore.setState({ uploadFile } as never);
    useTaskStore.setState({ setEvidence: vi.fn() } as never);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render(<TaskEvidence task={tasks.open} />);
    const input = host.querySelector('input[type="file"]') as HTMLInputElement;
    const pick = (file: File) =>
      act(async () => {
        Object.defineProperty(input, "files", {
          value: [file],
          configurable: true,
        });
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    await pick(new File(["x"], "readings.csv"));
    expect(toast.mock.calls[0][0]).toEqual({
      title: { key: "task.fileAttached", vars: { name: "readings.csv" } },
    });
    expect(useToastStore.getState().toasts[0].title).toBe(
      "readings.csv attached",
    );

    act(() => {
      useProjectStore.setState({ projects: [] } as never);
      useDmpStore.setState({ dmps: [] } as never);
    });
    await pick(new File(["x"], "other.csv"));
    expect(toast.mock.calls[1][0]).toEqual({
      title: { key: "task.noProject" },
      description: { key: "task.noProjectHint" },
      variant: "destructive",
    });
  });

  it("steps redrafted, none came back, and the AI failing", async () => {
    useTaskStore.setState({
      replaceChecklist: vi.fn(async () => true),
    } as never);
    const draft = vi.spyOn(aiResults, "draftChecklist");
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    const report = vi.spyOn(aiErrors, "reportAiError");
    await render(<TaskEvidence task={tasks.open} />);
    const redraft = () =>
      [...host.querySelectorAll("button")].find(
        (b) => b.className.includes("mt-2") && b.querySelector("svg"),
      )!;

    draft.mockResolvedValueOnce({
      steps: ["a", "b"],
      result: {
        usage: {
          input_tokens: 1000,
          output_tokens: 234,
          cached_input_tokens: 0,
        },
      },
    } as never);
    await click(redraft());
    draft.mockResolvedValueOnce({
      steps: [],
      result: {
        usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
      },
    } as never);
    await click(redraft());
    const failure = new AiError({
      code: "model_error",
      retryable: true,
      userMessage: "Nothing.",
    });
    draft.mockRejectedValueOnce(failure);
    await click(redraft());

    expect(toast.mock.calls.slice(0, 2)).toEqual([
      [
        {
          title: { key: "task.stepsDrafted", vars: { count: 2 } },
          description: {
            key: "task.stepsDraftedHint",
            vars: { tokens: (1234).toLocaleString() },
          },
        },
      ],
      [
        {
          title: { key: "task.noStepsBack" },
          description: { key: "task.noStepsBackHint" },
          variant: "destructive",
        },
      ],
    ]);
    expect(
      useToastStore
        .getState()
        .toasts.slice(0, 2)
        .map((t) => [t.title, t.description]),
    ).toEqual([
      [
        "2 steps drafted",
        `Steps already ticked were kept · ${(1234).toLocaleString()} tokens.`,
      ],
      ["No steps came back", "Try a different direction."],
    ]);
    expect(report).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({ title: "task.draftStepsFailed" }),
    );
    expect(useToastStore.getState().toasts[2].title).toBe(
      "Couldn't draft the steps",
    );
  });

  it("a suggested direction: put in the box in the chosen language", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render(<TaskEvidence task={tasks.open} />);
    const chip = [
      ...host.querySelectorAll("button.rounded-full"),
    ][0] as HTMLElement;
    await click(chip);
    const box = host.querySelectorAll("input")[
      host.querySelectorAll("input").length - 1
    ] as HTMLInputElement;
    expect(box.value).toBe(chip.textContent);
    expect(box.value).toMatch(THAI);
  });
});

describe("dates, in Thai the Thai way (E)", () => {
  // Where a date showed in English, a Thai one shows now: Buddhist Era
  // years, Thai months, times relative to now in Thai.
  for (const [state, reach] of Object.entries(states)) {
    const english = (englishBefore as Record<string, string[]>)[state] ?? [];
    if (englishDates(english).length === 0) continue;
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      const shown = seen();
      expect(englishDates(shown)).toEqual([]);
      expect(gregorianYears(shown)).toEqual([]);
      expect(thaiDates(shown).length).toBeGreaterThanOrEqual(
        englishDates(english).length,
      );
    });
  }
});
