import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as aiResults from "@/api/aiResults";
import { AiError } from "@/api/aiContract";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { validateProposalFile } from "@/components/ui/file-dropzone";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";
import * as aiErrors from "@/store/aiErrors";
import {
  useDmpStore,
  type DmpRecord,
  type PlanVersion,
} from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { MyDmps } from "@/pages/dmps/MyDmps";
import { Status } from "@/pages/status/Status";
import { Upload } from "@/pages/upload/Upload";
import englishBefore from "./dmpEnglish.fixture.json";
import { englishDates, gregorianYears, thaiDates } from "@/test/dateWords";

/**
 * DMP pages localization: MyDmps (with DmpListCard), Status, and Upload
 * (with FileDropzone). The English these showed before was recorded from
 * the code before this change (dmpEnglish.fixture.json: every text,
 * aria-label, title and placeholder, in each state); in English it must
 * stay word for word. In Thai, every word of theirs is Thai: what stays is
 * the person's own data, numbers, dates (formatting them is a later step),
 * acronyms such as DMP and AI, and the product's name.
 *
 * Parts these pages show that are outside this batch are left out of the
 * page here, so they can't be mistaken for it: the export panel, version
 * history, the reopen-tasks prompt, editing an approved plan, the quota
 * indicator and the new-project dialog.
 */
vi.mock("@/components/dmp/ExportPanel", () => ({ ExportPanel: () => null }));
vi.mock("@/components/dmp/RdmSyncPanel", () => ({ RdmSyncPanel: () => null }));
vi.mock("@/components/dmp/VersionHistory", () => ({
  VersionHistory: () => null,
}));
vi.mock("@/components/task/ReopenTasksPrompt", () => ({
  ReopenTasksPrompt: () => null,
}));
vi.mock("@/components/dmp/EditApprovedPlan", () => ({
  EditApprovedPlan: () => null,
}));
vi.mock("@/components/ui/quota-indicator", () => ({
  QuotaIndicator: () => null,
}));
vi.mock("@/components/project/CreateProjectDialog", () => ({
  CreateProjectDialog: () => null,
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_DMP_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;
const NOW = new Date("2026-03-10T12:00:00.000Z");

const at = (iso: string) => new Date(iso);
const version = (over: Partial<PlanVersion>): PlanVersion =>
  ({
    number: 1,
    status: "approved",
    edit_type: "major",
    changes: [],
    snapshot: {
      title: "Coral reef survey",
      dataset: [
        { dataset_id: "d1", title: "Reef photos" },
        { dataset_id: "d2", title: "Water samples" },
      ],
    },
    created_at: at("2026-01-01T00:00:00.000Z"),
    minor_edits: [],
    ...over,
  }) as unknown as PlanVersion;

const plan = (over: Partial<DmpRecord>): DmpRecord =>
  ({
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Coral reef survey",
    description: "Photos and water samples from three reefs.",
    status: "draft",
    created_at: at("2026-01-01T00:00:00.000Z"),
    updated_at: at("2026-03-08T12:00:00.000Z"),
    tasks_generated: false,
    draft: {},
    versions: [],
    ...over,
  }) as DmpRecord;

const library: DmpRecord[] = [
  plan({ dmp_id: "dmp-1", dataset_count: 2, contributor_count: 1 }),
  plan({
    dmp_id: "dmp-2",
    title: "Village interviews",
    description: "",
    status: "pending",
    project_id: "p2",
    dataset_count: 1,
    contributor_count: 3,
    updated_at: at("2026-02-01T12:00:00.000Z"),
  }),
  plan({
    dmp_id: "dmp-3",
    title: "Soil cores",
    description: "Cores from the north field.",
    status: "approved",
    updated_at: at("2026-03-10T11:00:00.000Z"),
  }),
  plan({
    dmp_id: "dmp-4",
    title: "Old pilot",
    description: "The first try.",
    status: "approved",
    archived_at: at("2026-02-20T00:00:00.000Z"),
    updated_at: at("2025-12-01T00:00:00.000Z"),
  }),
];

const approver = { name: "Dr. Somchai Dee", position: "Committee chair" };

/** The person's own data, and the product's name: shown as they are in any language. */
const DATA = () => [
  ...library.flatMap((d) => [
    d.title,
    d.description,
    formatDistanceToNow(d.updated_at, { addSuffix: true }),
  ]),
  "Reef Project",
  "Village Project",
  `${approver.name} (${approver.position})`,
  "Please name the repository.",
  "reef-proposal.docx",
  "old-proposal.docx",
  "notes.pdf",
  "DMP-Researcher",
  ".docx",
];
const MONTHS = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;
/**
 * Pieces drawn by shared parts outside this batch, named so they can't hide
 * anything else: none left (the confirm dialog's close button is localized).
 */
const OUTSIDE: [RegExp, string][] = [];
const englishIn = (entry: string) => {
  let rest = entry;
  for (const [pattern] of OUTSIDE) rest = rest.replace(pattern, "");
  rest = rest.slice(rest.indexOf(":") + 1);
  for (const d of [...DATA()]
    .filter(Boolean)
    .sort((x, y) => y.length - x.length))
    rest = rest.split(d).join(" ");
  rest = rest.replace(MONTHS, " ").replace(/\b[A-Z]{2,}\b/g, " ");
  return /[A-Za-z]{2,}/.test(rest);
};
const notThai = (entries: string[]) => entries.filter(englishIn);

let host: HTMLDivElement;
let root: Root;

/** Every text, aria-label, title and placeholder on the page; an element's text runs read as one piece. */
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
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
  walk(document.body);
  return out;
};

const render = (entry: string) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[entry]}>
            <Routes>
              <Route path="/dmps" element={<MyDmps />} />
              <Route path="/dmp/:dmpId/status" element={<Status />} />
              <Route path="/upload" element={<Upload />} />
              <Route path="*" element={<p>elsewhere</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
const buttons = () => [...document.body.querySelectorAll("button")];
/** The button whose text is exactly this, the last one (a dialog's, when open). */
const button = (text: string) =>
  buttons()
    .filter((b) => b.textContent?.trim() === text)
    .at(-1);
const choose = (select: HTMLSelectElement, value: string) =>
  act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const pickFile = (file: File) =>
  act(async () => {
    const input = document.querySelector(
      "#proposal-upload",
    ) as HTMLInputElement;
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
const docx = (name = "reef-proposal.docx", size = 40_000) =>
  new File([new Uint8Array(size)], name, {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
/** The Generate tasks button, in whichever language shows (the dialog's when open). */
const generateTasks = () =>
  button("Generate tasks") ??
  button(translate("statusPage.generateTasks" as MessageKey));
const pending = <T,>() => new Promise<T>(() => undefined);

/** Opens plan `record` as the status page's plan. */
const showStatus = async (
  record: DmpRecord,
  extra: Record<string, unknown> = {},
) => {
  useDmpStore.setState({
    dmps: [record],
    openDmpId: record.dmp_id,
    status: record.status,
    draft: { title: record.title },
    ...extra,
  } as never);
  await render(`/dmp/${record.dmp_id}/status`);
};
const approved = (over: Partial<DmpRecord> = {}) =>
  plan({
    status: "approved",
    active_version: 1,
    versions: [version({ approver } as never)],
    ...over,
  });

const states: Record<string, () => Promise<void>> = {
  "my dmps, none": async () => {
    useDmpStore.setState({ dmps: [] } as never);
    await render("/dmps");
  },
  "my dmps, list": () => render("/dmps"),
  "my dmps, one plan": async () => {
    useDmpStore.setState({ dmps: [library[2]] } as never);
    await render("/dmps");
  },
  "my dmps, archived": async () => {
    await render("/dmps");
    await choose(
      document.querySelectorAll("select")[0] as HTMLSelectElement,
      "archived",
    );
  },
  "my dmps, nothing matches": async () => {
    await render("/dmps");
    await type(document.querySelector("input") as HTMLInputElement, "zzz");
  },
  "my dmps, bringing one back": async () => {
    await render("/dmps");
    await choose(
      document.querySelectorAll("select")[0] as HTMLSelectElement,
      "archived",
    );
    await click(buttons().find((b) => b.textContent?.includes("Old pilot")));
  },
  "status, approved by the committee": () => showStatus(approved()),
  "status, approved, no approver named, one output": () =>
    showStatus(
      approved({
        versions: [
          version({
            snapshot: {
              title: "Coral reef survey",
              dataset: [{ dataset_id: "d1", title: "Reef photos" }],
            },
          } as never),
        ],
      }),
    ),
  "status, approved, too few tokens": async () => {
    useQuotaStore.setState({
      hasTokensFor: () => false,
      tokensLeft: () => 120,
    } as never);
    await showStatus(approved());
  },
  "status, tasks created": () =>
    showStatus(approved(), { tasksGenerated: true }),
  "status, confirming tasks": async () => {
    await showStatus(approved());
    await click(generateTasks());
  },
  "status, generating tasks": async () => {
    vi.spyOn(aiResults, "draftTasks").mockReturnValue(pending());
    await showStatus(approved());
    await click(generateTasks());
    await click(generateTasks());
  },
  "status, pending review": () =>
    showStatus(
      plan({ status: "pending", versions: [version({ status: "pending" })] }),
    ),
  "status, independent, ready to finalize": () =>
    showStatus(plan({ plan_mode: "independent" })),
  "status, independent, finalized": () =>
    showStatus(approved({ plan_mode: "independent" })),
  "status, revision waiting on the committee": () =>
    showStatus(
      approved({
        versions: [
          version({ approver } as never),
          version({ number: 2, status: "pending" }),
        ],
      }),
    ),
  "status, revision to finalize yourself": () =>
    showStatus(
      approved({
        plan_mode: "independent",
        versions: [version({}), version({ number: 2, status: "pending" })],
      }),
    ),
  "status, sent back": () =>
    showStatus(
      plan({
        versions: [
          version({
            status: "rejected",
            approver,
            note: "Please name the repository.",
          } as never),
        ],
      }),
    ),
  "status, sent back, no one named": () =>
    showStatus(plan({ versions: [version({ status: "rejected" })] })),
  "upload, nothing chosen": () => render("/upload"),
  "upload, from a project, file chosen, replacing a proposal": async () => {
    useProjectStore.setState({
      files: [
        {
          file_id: "f0",
          project_id: "p1",
          purpose: "proposal",
          filename: "old-proposal.docx",
        },
      ],
    } as never);
    await render("/upload?project=p1");
    await pickFile(docx());
  },
  "upload, too few tokens": async () => {
    useQuotaStore.setState({
      hasTokensFor: () => false,
      tokensLeft: () => 0,
    } as never);
    await render("/upload");
    await pickFile(docx());
  },
  "upload, no projects": async () => {
    useProjectStore.setState({ projects: [] } as never);
    await render("/upload");
  },
  "upload, the wrong kind of file": async () => {
    await render("/upload");
    await pickFile(new File(["x"], "notes.pdf"));
  },
  "upload, a file too large": async () => {
    await render("/upload");
    await pickFile(docx("reef-proposal.docx", 21 * 1024 * 1024));
  },
  "upload, confirming": async () => {
    await render("/upload");
    await pickFile(docx());
    await click(
      button("Analyze & generate DMP") ??
        button(translate("upload.analyze" as MessageKey)),
    );
  },
  "upload, analyzing": async () => {
    useProjectStore.setState({ uploadFile: vi.fn(() => pending()) } as never);
    await render("/upload");
    await pickFile(docx());
    await click(
      button("Analyze & generate DMP") ??
        button(translate("upload.analyze" as MessageKey)),
    );
    await click(
      button("Analyze & generate") ??
        button(translate("upload.confirmAnalyze" as MessageKey)),
    );
  },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState({
    dmps: library,
    openDmpId: null,
    lastActiveDmpId: "dmp-1",
    draft: {},
    status: "draft",
    tasksGenerated: false,
    finalize: vi.fn(async () => true),
    markTasksGenerated: vi.fn(),
  } as never);
  useProjectStore.setState({
    projects: [
      { project_id: "p1", project_name: "Reef Project" },
      { project_id: "p2", project_name: "Village Project" },
    ],
    files: [],
  } as never);
  useQuotaStore.setState({
    hasTokensFor: () => true,
    tokensLeft: () => 1_000_000,
    refresh: vi.fn(async () => undefined),
  } as never);
  useTaskStore.setState({
    tasks: [],
    loadForPlans: vi.fn(async () => undefined),
  } as never);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const before = englishBefore as Record<string, string[]>;

describe("in English, every word as before", () => {
  const recorded: Record<string, string[]> = {};
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      await reach();
      const now = seen();
      if (RECORD) recorded[state] = now;
      else expect(now).toEqual(before[state]);
    });
  }
  if (RECORD)
    it("records the English", () => {
      expect(Object.keys(recorded)).toHaveLength(Object.keys(states).length);
      fs.writeFileSync(
        path.join(process.cwd(), "src/pages/dmps/dmpEnglish.fixture.json"),
        JSON.stringify(recorded, null, 1) + "\n",
      );
    });
});

describe("in Thai, every word of theirs in Thai", () => {
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      expect(notThai(seen())).toEqual([]);
      // The same places carry words: nothing went missing.
      expect(seen().length).toBe((before[state] ?? []).length);
    });
  }

  it("follows a change of language while it shows", async () => {
    await render("/dmps");
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
    act(() => useLocaleStore.getState().setLocale("en"));
    expect(seen()).toEqual(before["my dmps, list"]);
  });

  for (const [entry, english] of [
    ["/dmps", "My DMPs | DMP-Researcher"],
    ["/dmp/dmp-1/status", "Status | DMP-Researcher"],
    ["/upload", "Upload proposal | DMP-Researcher"],
  ] as const) {
    it(`the page title: ${english}`, async () => {
      useDmpStore.setState({ openDmpId: "dmp-1", status: "draft" } as never);
      await render(entry);
      await vi.waitFor(() => expect(document.title).toBe(english));
      act(() => useLocaleStore.getState().setLocale("th"));
      await vi.waitFor(() => expect(document.title).toMatch(THAI));
      expect(document.title.endsWith(" | DMP-Researcher")).toBe(true);
    });
  }
});

describe("what's chosen, saved and sent doesn't change", () => {
  it("my dmps: the filter and sort values, in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render("/dmps");
    const values = [...document.querySelectorAll("select")].map((s) =>
      [...s.querySelectorAll("option")].map((o) => o.value),
    );
    expect(values).toEqual([
      ["all", "draft", "pending", "approved", "archived"],
      ["all", "p1", "p2"],
      ["updated", "created", "title", "status"],
    ]);
  });

  it("my dmps: bringing a plan back still asks, and still unarchives it", async () => {
    const unarchiveDmp = vi.fn(async () => true);
    const openDmp = vi.fn(() => undefined);
    useDmpStore.setState({ unarchiveDmp, openDmp } as never);
    useLocaleStore.setState({ locale: "th" });
    await states["my dmps, bringing one back"]();
    expect(unarchiveDmp).not.toHaveBeenCalled();
    await click(button(translate("mydmps.unarchive" as MessageKey)));
    expect(unarchiveDmp).toHaveBeenCalledWith("dmp-4");
  });

  it("upload: the file checks, in English the same words as before", () => {
    const key = (f: File) => validateProposalFile(f);
    expect(key(docx())).toBeNull();
    expect(translate(key(new File(["x"], "notes.pdf")) as MessageKey)).toBe(
      "Only .docx files are supported.",
    );
    expect(
      translate(key(docx("big.docx", 21 * 1024 * 1024)) as MessageKey),
    ).toBe("This file is too large. The limit is 20 MB.");
  });

  it("status: tasks are drafted from the same outputs, in Thai", async () => {
    const draft = vi.spyOn(aiResults, "draftTasks").mockReturnValue(pending());
    useLocaleStore.setState({ locale: "th" });
    await showStatus(approved());
    await click(button(translate("statusPage.generateTasks" as MessageKey)));
    await click(button(translate("statusPage.generateTasks" as MessageKey)));
    expect(draft).toHaveBeenCalledWith("dmp-1", { datasetIds: ["d1", "d2"] });
  });
});

describe("notices are messages", () => {
  const titles = () =>
    useToastStore.getState().toasts.map((t) => [t.title, t.description]);
  const usage = {
    input_tokens: 1000,
    output_tokens: 234,
    cached_input_tokens: 0,
  };

  it("tasks generated: in English as before; in Thai, Thai", async () => {
    const tasks = [
      {
        title: "Back up photos",
        lifecycle_stage: "collect",
        priority: "medium",
      },
    ];
    vi.spyOn(aiResults, "draftTasks").mockResolvedValue({
      tasks,
      result: { usage },
    } as never);
    useTaskStore.setState({
      addGeneratedTasks: vi.fn(async () => true),
    } as never);
    await states["status, confirming tasks"]();
    await click(button("Generate tasks"));
    expect(titles()).toEqual([
      ["1 tasks generated", `Used ${(1234).toLocaleString()} tokens.`],
    ]);
    // The reason is a message, put into words in the language shown.
    expect(useToastStore.getState().toasts[0].messages).toEqual({
      description: {
        key: "statusPage.tokensUsed",
        vars: { tokens: (1234).toLocaleString() },
      },
    });

    act(() => root.unmount());
    root = createRoot(host);
    useToastStore.setState({ toasts: [] });
    useLocaleStore.setState({ locale: "th" });
    await showStatus(approved());
    await click(button(translate("statusPage.generateTasks" as MessageKey)));
    await click(button(translate("statusPage.generateTasks" as MessageKey)));
    const [[title, description]] = titles();
    expect(title).toBe(
      translate("statusPage.tasksGenerated" as MessageKey, { count: 1 }),
    );
    expect(title).toMatch(THAI);
    expect(description).toMatch(THAI);
  });

  it("no tasks came back, and drafting failing", async () => {
    const draft = vi.spyOn(aiResults, "draftTasks");
    const report = vi.spyOn(aiErrors, "reportAiError");
    draft.mockResolvedValueOnce({ tasks: [], result: { usage } } as never);
    await states["status, confirming tasks"]();
    await click(button("Generate tasks"));
    const failure = new AiError({
      code: "model_error",
      retryable: true,
      userMessage: "Nothing.",
    });
    draft.mockRejectedValueOnce(failure);
    await click(button("Generate tasks"));
    await click(button("Generate tasks"));
    expect(titles().slice(0, 2)).toEqual([
      [
        "No tasks came back",
        "The AI didn't draft any usable tasks. Try again.",
      ],
      ["Couldn't generate tasks", "Nothing."],
    ]);
    expect(report).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({ title: "statusPage.generateFailed" }),
    );
    expect(useToastStore.getState().toasts[0].messages).toEqual({
      title: { key: "statusPage.noTasksBack" },
      description: { key: "statusPage.noTasksBackHint" },
    });
  });

  it("finalizing a plan, and a version, yourself", async () => {
    await states["status, independent, ready to finalize"]();
    await click(button("Finalize plan"));
    act(() => root.unmount());
    root = createRoot(host);
    await states["status, revision to finalize yourself"]();
    await click(button("Finalize version 2"));
    expect(titles().map(([t]) => t)).toEqual([
      "Plan finalized",
      "Version 2 is now in force",
    ]);
  });

  it("finalizing in Thai: said in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["status, independent, ready to finalize"]();
    await click(button(translate("activation.finalize")));
    expect(titles()[0][0]).toBe(
      translate("statusPage.planFinalized" as MessageKey),
    );
    expect(titles()[0][0]).toMatch(THAI);
  });

  it("the analysis failing: named by its key, the same words in English", async () => {
    const report = vi.spyOn(aiErrors, "reportAiError");
    const failure = new AiError({
      code: "model_error",
      retryable: true,
      userMessage: "Nothing.",
    });
    useProjectStore.setState({
      uploadFile: vi.fn(async () => ({ file_id: "f1" })),
    } as never);
    useDmpStore.setState({
      analyzeProposal: vi.fn(async () => Promise.reject(failure)),
    } as never);
    await states["upload, confirming"]();
    await click(button("Analyze & generate"));
    expect(report).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({ title: "upload.analyzeFailed" }),
    );
    expect(titles()[0][0]).toBe("Couldn't analyze the proposal");
  });
});

describe("dates, in Thai the Thai way (E)", () => {
  // Where a date showed in English, a Thai one shows now: Buddhist Era
  // years, Thai months, times relative to now in Thai.
  for (const [state, reach] of Object.entries(states)) {
    const english = before[state] ?? [];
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
