import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fileApi } from "@/api/fileApi";
import { ApiError } from "@/api/http";
import { FileList } from "@/components/file/FileList";
import { CreateProjectDialog } from "@/components/project/CreateProjectDialog";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { translate, useLocale, useLocaleStore } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import * as serverSync from "@/store/serverSync";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { englishDates, gregorianYears } from "@/test/dateWords";
import { ProjectDetail } from "./ProjectDetail";
import { Projects } from "./Projects";
import before_ from "./projectScreensEnglish.fixture.json";

/**
 * The project screens: the list, a project with its proposal, plans, tasks,
 * files and team, and making a project.
 *
 * In English every word is as before (projectScreensEnglish.fixture.json,
 * recorded from the code before this change); in Thai every word of ours is
 * Thai, in the same places. What's created, uploaded, removed and archived
 * is the same in both. The one change to the English, agreed on: a failure
 * the app knows by its code is told in the app's words for it (`errorText`),
 * as an upload's already was.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_PROJECT_SCREENS_FIXTURE === "1";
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

/** The person's own words, and the server's. Nothing of the app's. */
const DATA = [
  "Reef project",
  "Coral counts.",
  "Reef plan",
  "Reef samples",
  "Back up raw files",
  "proposal.docx",
  "notes.docx",
  "Aran Chai",
  "aran@example.org",
  "Mali Dee",
  "mali@example.org",
  "The disk is full.",
];
/** English left once the person's words and acronyms (DMP, KB) are out. */
const englishIn = (entry: string) => {
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of DATA) rest = rest.split(d).join(" ");
  return /[A-Za-z]{2,}/.test(rest.replace(/\b[A-Z]{2,}\b/g, " "));
};
const notThai = (entries: string[]) => entries.filter(englishIn);

const day = (d: number) => new Date(2026, 2, d, 9, 0);
const project = (over: object = {}) => ({
  project_id: "p1",
  project_name: "Reef project",
  description: "Coral counts.",
  status: "active",
  plan_mode: "institutional",
  ...over,
});
const file = (over: object = {}) => ({
  file_id: "f1",
  project_id: "p1",
  filename: "notes.docx",
  purpose: "evidence",
  uploaded_at: day(2),
  metadata: { byte_size: 2048 },
  ...over,
});
const plan = (over: object = {}) => ({
  dmp_id: "dmp-1",
  project_id: "p1",
  title: "Reef plan",
  status: "approved",
  plan_mode: "institutional",
  active_version: 1,
  versions: [{ number: 1, status: "approved", snapshot: { dataset: [] } }],
  draft: { dataset: [] },
  created_at: day(1),
  updated_at: day(5),
  ...over,
});
const waiting = plan({
  dmp_id: "dmp-2",
  versions: [
    { number: 1, status: "approved", snapshot: { dataset: [] } },
    { number: 2, status: "pending", snapshot: { dataset: [] } },
  ],
});
const task = (over: object = {}) => ({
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
});
const users = [
  {
    user_id: "u1",
    name: "Aran",
    surname: "Chai",
    email: "aran@example.org",
  },
  { user_id: "u2", name: "Mali", surname: "Dee", email: "mali@example.org" },
];
const members = (["researcher", "committee", "chief"] as const).map(
  (project_role, i) => ({
    project_id: "p1",
    user_id: `u${i + 1}`,
    project_role,
  }),
);

const load = ({
  projects = [project()] as object[],
  files = [] as object[],
  plans = [] as object[],
  tasks = [] as object[],
  team = [] as object[],
  role = "researcher",
  account = "institutional",
} = {}) => {
  useAuthStore.setState({
    userId: "u1",
    user: { ...users[0], role, account_type: account },
  } as never);
  useProjectStore.setState({
    projects,
    files,
    members: team,
    getUser: (id: string) => users.find((u) => u.user_id === id),
    getResearcherFor: () => users[0],
  } as never);
  useDmpStore.setState({ dmps: plans, openDmpId: null } as never);
  useTaskStore.setState({ tasks } as never);
};

/** As App does: all of it is drawn again when the language changes. */
const Shell = ({ make }: { make?: () => React.ReactElement }) => {
  useLocale();
  if (make) return make();
  return (
    <Routes>
      <Route path="/projects" element={<Projects />} />
      <Route path="/projects/:projectId" element={<ProjectDetail />} />
      <Route path="*" element={null} />
    </Routes>
  );
};
const show = (at: string, make?: () => React.ReactElement) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[at]}>
            <Shell make={make} />
          </MemoryRouter>
          <Toaster />
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const list = () => show("/projects");
const detail = (id = "p1") => show(`/projects/${id}`);
const files = (props: { readOnly?: boolean } = {}) =>
  show("/", () => <FileList projectId="p1" {...props} />);
const onOpenChange = vi.fn();
const onCreated = vi.fn();
const create = () =>
  show("/", () => (
    <CreateProjectDialog
      open
      onOpenChange={onOpenChange}
      onCreated={onCreated}
    />
  ));

const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
const type = (selector: string, value: string) =>
  act(async () => {
    const el = document.body.querySelector(selector)!;
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
/** The last button of a dialog: what it's for. */
const go = () => click([...dialog()!.querySelectorAll("button")].at(-1));
const fileButtons = () => [...host.querySelectorAll("li button")];
const pickFile = async () => {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  const picked = new File(["x"], "notes.docx");
  Object.defineProperty(input, "files", {
    value: [picked],
    configurable: true,
  });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  return picked;
};
const fails = (code = "storage_full", message = "The disk is full.") =>
  vi.fn(async () => {
    throw new ApiError({ status: 500, code, message });
  });
const remove = async () => {
  await click(fileButtons()[1]);
  await go();
};
const removeFails = async (removeFile: unknown) => {
  load({ files: [file()] });
  useProjectStore.setState({ removeFile } as never);
  await files();
  await remove();
};

const states: Record<string, () => Promise<void>> = {
  // The list.
  "projects, some": async () => {
    load({
      projects: [
        project(),
        project({
          project_id: "p2",
          status: "draft",
          description: undefined,
          proposal_file_id: "f1",
        }),
        project({ project_id: "p3", status: "done" }),
      ],
      files: [
        file(),
        file({ file_id: "f2", project_id: "p2" }),
        file({ file_id: "f3", project_id: "p2" }),
      ],
      team: [
        ...members.slice(0, 1),
        ...members.map((m) => ({ ...m, project_id: "p2" })),
      ],
      plans: [waiting],
    });
    await list();
  },
  "projects, none yet": async () => {
    load({ projects: [] });
    await list();
  },
  "projects, none yet, for the committee": async () => {
    load({ projects: [], role: "committee" });
    await list();
  },

  // One project.
  "project, not found": async () => {
    load();
    await detail("gone");
  },
  "project, nothing in it": async () => {
    load({ projects: [project({ description: "" })] });
    await detail();
  },
  "project, nothing in it, for the committee": async () => {
    load({ role: "committee" });
    await detail();
  },
  "project, under way": async () => {
    load({
      projects: [project({ proposal_file_id: "f1" })],
      files: [file({ filename: "proposal.docx", purpose: "proposal" })],
      plans: [
        plan({
          draft: {
            dataset: ["planned", "collected"].map((status, i) => ({
              dataset_id: `d${i}`,
              title: "Reef samples",
              status,
            })),
          },
        }),
        waiting,
        plan({
          dmp_id: "dmp-3",
          status: "draft",
          active_version: undefined,
          versions: [],
        }),
      ],
      tasks: [
        task(),
        task({ task_id: "t2", status: "done", lifecycle_stage: "share" }),
      ],
      team: members,
    });
    await detail();
  },
  "project, under way, for the committee": async () => {
    load({
      role: "committee",
      projects: [project({ proposal_file_id: "f1" })],
      files: [
        file({
          filename: "proposal.docx",
          purpose: "proposal",
          metadata: undefined,
        }),
      ],
      plans: [plan(), waiting],
      tasks: [task()],
      team: members,
    });
    await detail();
  },
  "project, one earlier proposal, one plan by oneself": async () => {
    load({
      projects: [project({ proposal_file_id: "f1", plan_mode: "independent" })],
      files: [
        file({ purpose: "proposal", metadata: { byte_size: 12 } }),
        file({
          file_id: "f2",
          purpose: "proposal",
          superseded_at: day(6),
          metadata: { byte_size: 3_000_000 },
        }),
      ],
      plans: [plan({ plan_mode: "independent" })],
      tasks: [task({ status: "cancelled" })],
    });
    await detail();
  },
  "project, several earlier proposals": async () => {
    load({
      projects: [project({ proposal_file_id: "f1" })],
      files: [
        file({ purpose: "proposal" }),
        file({ file_id: "f2", purpose: "proposal", superseded_at: day(6) }),
        file({ file_id: "f3", purpose: "proposal", superseded_at: day(7) }),
      ],
    });
    await detail();
  },

  // Making one.
  "create, for a committee": async () => {
    load();
    await create();
  },
  "create, a citizen researcher": async () => {
    load({ account: "citizen" });
    await create();
  },
  "toast, not created": async () => {
    load();
    vi.spyOn(serverSync, "createProjectOnServer").mockImplementation(fails());
    await create();
    await type("#project-name", "Reef project");
    await go();
  },

  // Files.
  "files, none": async () => {
    load();
    await files();
  },
  "files, none, read only": async () => {
    load();
    await files({ readOnly: true });
  },
  "files, each kind": async () => {
    load({
      projects: [project({ proposal_file_id: "f1" })],
      files: [
        file({ purpose: "proposal" }),
        file({ file_id: "f2", purpose: "task_deliverable" }),
        file({ file_id: "f3", superseded_at: day(6), metadata: undefined }),
      ],
    });
    await files();
  },
  "confirm, removing a file": async () => {
    load({ files: [file()] });
    await files();
    await click(fileButtons()[1]);
  },
  "toast, uploaded": async () => {
    load();
    useProjectStore.setState({ uploadFile: async () => file() } as never);
    await files();
    await pickFile();
  },
  "toast, not downloaded": async () => {
    load({ files: [file()] });
    vi.spyOn(fileApi, "download").mockImplementation(fails());
    await files();
    await click(fileButtons()[0]);
  },
  "toast, no copy to download": async () => {
    load({ files: [file()] });
    vi.spyOn(fileApi, "download").mockResolvedValue(null as never);
    await files();
    await click(fileButtons()[0]);
  },
  "toast, removed": () => removeFails(async () => undefined),
  "toast, not removed": () => removeFails(fails()),
  "toast, a task's evidence": () => removeFails(fails("file_in_use")),
  "toast, archived": async () => {
    vi.spyOn(serverSync, "archiveFileOnServer").mockResolvedValue(undefined);
    await removeFails(fails("file_in_use"));
    await act(async () => useToastStore.getState().toasts[0].action!.onClick());
  },
};
/** Over a dialog, a toast's own words; otherwise all that's on screen. */
const shownIn = (state: string) =>
  state === "toast, not created"
    ? useToastStore
        .getState()
        .toasts.flatMap((t) => [`text:${t.title}`, `text:${t.description}`])
    : seen();

const real = {
  auth: useAuthStore.getState(),
  dmp: useDmpStore.getState(),
  task: useTaskStore.getState(),
  project: useProjectStore.getState(),
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 2, 10, 12, 0) });
  localStorage.clear();
  useLocaleStore.setState({ locale: "en" });
  onOpenChange.mockClear();
  onCreated.mockClear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useAuthStore.setState(real.auth, true);
  useDmpStore.setState(real.dmp, true);
  useTaskStore.setState(real.task, true);
  useProjectStore.setState(real.project, true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const recorded: Record<string, string[]> = {};
describe("in English, every word as before", () => {
  for (const [state, reach] of Object.entries(states))
    it(state, async () => {
      await reach();
      if (/^(confirm|create)/.test(state)) expect(dialog()).not.toBeNull();
      if (/^toast/.test(state))
        expect(useToastStore.getState().toasts.length).toBeGreaterThan(0);
      expect(shownIn(state).length).toBeGreaterThan(0);
      if (RECORD) recorded[state] = shownIn(state);
      else expect(shownIn(state)).toEqual(before[state]);
    });
  if (RECORD)
    it("(recording)", () =>
      fs.writeFileSync(
        path.join(
          process.cwd(),
          "src/pages/projects/projectScreensEnglish.fixture.json",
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
    if (!/^confirm/.test(state))
      it(`${state}: follows a change of language`, async () => {
        await reach();
        act(() => useLocaleStore.getState().setLocale("th"));
        expect(notThai(seen())).toEqual([]);
        act(() => useLocaleStore.getState().setLocale("en"));
        if (state !== "toast, not created")
          expect(seen()).toEqual(before[state]);
      });
  }

  it("the browser tab's title: the list's follows, a project's is its name", async () => {
    load();
    await list();
    await vi.waitFor(() =>
      expect(document.title).toBe("Projects | DMP-Researcher"),
    );
    act(() => useLocaleStore.getState().setLocale("th"));
    await vi.waitFor(() =>
      expect(document.title).toBe("โครงการ | DMP-Researcher"),
    );
  });

  it("a project's status and the team's roles, by name", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["project, under way"]();
    const shown = seen();
    for (const word of [
      "กำลังดำเนินการ",
      "นักวิจัย",
      "กรรมการ",
      "ประธานกรรมการ",
      "ผลผลิต: วางแผนไว้, เก็บแล้ว",
      "รวบรวม 0/1",
      "เผยแพร่ 1/1",
    ])
      expect(shown).toContain(`text:${word}`);
  });
});

describe("a stored value the app has no words for", () => {
  for (const locale of ["en", "th"] as const)
    it(`${locale}: shows as it is, or not at all, and the page stands`, async () => {
      useLocaleStore.setState({ locale });
      load({
        projects: [project({ status: "paused" })],
        files: [file({ purpose: "minutes" }), file({ purpose: undefined })],
        team: [{ ...members[0], project_role: "observer" }],
        plans: [
          plan({
            draft: { dataset: [{ status: "lost" }, { status: "shared" }] },
          }),
        ],
        tasks: [task()],
      });
      await detail();
      const shown = seen();
      const words = {
        en: ["paused", "minutes", "observer", "Outputs: lost, shared"],
        th: ["paused", "minutes", "observer", "ผลผลิต: lost, เผยแพร่แล้ว"],
      }[locale];
      for (const word of words) expect(shown).toContain(`text:${word}`);
      expect(shown.join()).not.toMatch(/undefined/);
    });

  it("an output with no status yet counts as planned, as before", async () => {
    useLocaleStore.setState({ locale: "th" });
    load({ plans: [plan({ draft: { dataset: [{}] } })], tasks: [task()] });
    await detail();
    expect(seen()).toContain("text:ผลผลิต: วางแผนไว้");
  });
});

describe("removing a file", () => {
  it("the whole dialog, in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["confirm, removing a file"]();
    expect(seen()).toEqual([
      "text:ลบ notes.docx หรือไม่",
      "aria-label:ปิด",
      "text:ไฟล์นี้และทุกอย่างที่อ้างถึงไฟล์จะไม่มีไฟล์แนบนี้อีก",
      "text:เก็บไว้",
      "text:ลบไฟล์",
    ]);
  });

  for (const locale of ["en", "th"] as const) {
    it(`${locale}: only confirming removes it, and that file`, async () => {
      useLocaleStore.setState({ locale });
      const removeFile = vi.fn(async () => undefined);
      load({ files: [file(), file({ file_id: "f2" })] });
      useProjectStore.setState({ removeFile } as never);
      await files();
      await click(fileButtons()[3]);
      await click(
        [...dialog()!.querySelectorAll("button")].find(
          (b) => b.textContent === translate("dialog.keep"),
        ),
      );
      expect(dialog()).toBeNull();
      await click(fileButtons()[3]);
      await click(dialog()!.querySelector("[aria-label]"));
      expect(dialog()).toBeNull();
      expect(removeFile).not.toHaveBeenCalled();
      expect(useToastStore.getState().toasts).toEqual([]);
      await click(fileButtons()[3]);
      await go();
      expect(removeFile.mock.calls).toEqual([["f2"]]);
    });

    it(`${locale}: a task's evidence: archived only when asked, by its id`, async () => {
      useLocaleStore.setState({ locale });
      const archive = vi
        .spyOn(serverSync, "archiveFileOnServer")
        .mockResolvedValue(undefined);
      await states["toast, a task's evidence"]();
      expect(archive).not.toHaveBeenCalled();
      await act(async () =>
        useToastStore.getState().toasts[0].action!.onClick(),
      );
      expect(archive.mock.calls).toEqual([["f1"]]);
    });

    it(`${locale}: refused for another reason: no archiving offered`, async () => {
      useLocaleStore.setState({ locale });
      await states["toast, not removed"]();
      expect(useToastStore.getState().toasts[0].action).toBeUndefined();
    });
  }
});

describe("archiving a file that fails", () => {
  const archive = async () => {
    await states["toast, a task's evidence"]();
    await act(async () => useToastStore.getState().toasts[0].action!.onClick());
  };
  const last = () => useToastStore.getState().toasts.at(-1)!;

  for (const [locale, title, offline] of [
    [
      "en",
      "notes.docx wasn't archived",
      "Couldn't reach the server. Check your connection and try again.",
    ],
    [
      "th",
      "เก็บถาวร notes.docx ไม่สำเร็จ",
      "ติดต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    ],
  ] as const) {
    it(`${locale}: says so, with the reason, and never that it's archived`, async () => {
      useLocaleStore.setState({ locale });
      vi.spyOn(serverSync, "archiveFileOnServer").mockImplementation(
        fails("network", "The connection dropped."),
      );
      await archive();
      expect(useToastStore.getState().toasts).toHaveLength(2);
      expect(last()).toMatchObject({
        title,
        description: offline,
        variant: "destructive",
      });
      // Still in the list: nothing was archived.
      expect(host.textContent).toContain("notes.docx");
    });
  }

  it("the server's own reason, as it came", async () => {
    vi.spyOn(serverSync, "archiveFileOnServer").mockImplementation(fails());
    await archive();
    expect(last().description).toBe("The disk is full.");
  });

  it("isn't told to someone who signed in meanwhile", async () => {
    let fail!: (err: Error) => void;
    vi.spyOn(serverSync, "archiveFileOnServer").mockReturnValue(
      new Promise<void>((_, reject) => (fail = reject)),
    );
    await archive();
    const told = useToastStore.getState().toasts.length;
    await act(async () => useAuthStore.setState({ userId: "u2" } as never));
    await act(async () => fail(new Error("late")));
    expect(useToastStore.getState().toasts.length).toBeLessThanOrEqual(told);
    expect(
      useToastStore
        .getState()
        .toasts.some((t) => String(t.title).includes("archived")),
    ).toBe(false);
  });
});

describe("what's sent is the same in either language", () => {
  for (const locale of ["en", "th"] as const) {
    it(`${locale}: a new project`, async () => {
      useLocaleStore.setState({ locale });
      const made = project();
      const ask = vi
        .spyOn(serverSync, "createProjectOnServer")
        .mockResolvedValue(made as never);
      load();
      await create();
      await type("#project-name", "   ");
      await go();
      expect(ask).not.toHaveBeenCalled();
      await type("#project-name", " Reef project ");
      await go();
      await type("#project-name", "Reef project");
      await type("#project-description", " Coral counts. ");
      await go();
      expect(ask.mock.calls).toEqual([
        [{ project_name: "Reef project", description: undefined }],
        [{ project_name: "Reef project", description: "Coral counts." }],
      ]);
      expect(onCreated).toHaveBeenCalledWith(made);
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it(`${locale}: a project not created: the dialog stays, with what was typed`, async () => {
      useLocaleStore.setState({ locale });
      await states["toast, not created"]();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(onCreated).not.toHaveBeenCalled();
      expect(
        document.querySelector<HTMLInputElement>("#project-name")!.value,
      ).toBe("Reef project");
    });

    it(`${locale}: a file, with its purpose as it's stored`, async () => {
      useLocaleStore.setState({ locale });
      const uploadFile = vi.fn(async (_: unknown) => file());
      load();
      useProjectStore.setState({ uploadFile } as never);
      await files();
      expect([...host.querySelectorAll("option")].map((o) => o.value)).toEqual([
        "proposal",
        "task_deliverable",
        "evidence",
      ]);
      const first = await pickFile();
      await type("select", "task_deliverable");
      const second = await pickFile();
      expect(uploadFile.mock.calls).toEqual([
        [{ file: first, projectId: "p1", purpose: "evidence" }],
        [{ file: second, projectId: "p1", purpose: "task_deliverable" }],
      ]);
    });
  }
});

describe("why it failed: the app's words where it knows the code", () => {
  const offline = () => fails("network", "The connection dropped.");
  const reasons: Record<string, (fail: ReturnType<typeof fails>) => unknown> = {
    "making a project": async (fail) => {
      load();
      vi.spyOn(serverSync, "createProjectOnServer").mockImplementation(fail);
      await create();
      await type("#project-name", "Reef project");
      await go();
    },
    "downloading a file": async (fail) => {
      load({ files: [file()] });
      vi.spyOn(fileApi, "download").mockImplementation(fail);
      await files();
      await click(fileButtons()[0]);
    },
    "removing a file": (fail) => removeFails(fail),
  };
  const reason = () => useToastStore.getState().toasts[0].description;
  for (const [what, reach] of Object.entries(reasons)) {
    it(`${what}: offline, in the chosen language`, async () => {
      await reach(offline());
      expect(reason()).toBe(
        "Couldn't reach the server. Check your connection and try again.",
      );
      act(() => useToastStore.setState({ toasts: [] }));
      act(() => root.unmount());
      root = createRoot(host);
      useLocaleStore.setState({ locale: "th" });
      await reach(offline());
      expect(reason()).toBe(translate("error.network"));
      expect(reason()).toMatch(/^ติดต่อเซิร์ฟเวอร์ไม่ได้/);
    });

    it(`${what}: the server's own reason, as it came`, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach(fails());
      expect(reason()).toBe("The disk is full.");
    });
  }
});
