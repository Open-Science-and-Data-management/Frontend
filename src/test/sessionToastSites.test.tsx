import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Screens around the action under test, not part of it.
vi.mock("@/layouts/PlanEditorLayout", () => ({ PlanEditorLayout: () => null }));
vi.mock("@/components/dmp/DmpReview", () => ({ DmpReview: () => null }));
vi.mock("@/components/dcc/DccSummary", () => ({ DccSummary: () => null }));
vi.mock("@/components/dmp/RdmSyncPanel", () => ({ RdmSyncPanel: () => null }));
vi.mock("@/components/review/ChangeList", () => ({ ChangeList: () => null }));
vi.mock("@/components/review/VersionHistory", () => ({
  VersionHistory: () => null,
}));

import App from "@/App";
import * as aiResults from "@/api/aiResults";
import { dccApi } from "@/api/dccApi";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { fileApi } from "@/api/fileApi";
import { ApiError } from "@/api/http";
import { notificationsApi } from "@/api/notificationsApi";
import { projectsApi } from "@/api/projectsApi";
import { tasksApi } from "@/api/tasksApi";
import { ConflictPanel } from "@/components/dmp/ConflictPanel";
import { FileList } from "@/components/file/FileList";
import { CreateProjectDialog } from "@/components/project/CreateProjectDialog";
import { ReopenTasksPrompt } from "@/components/task/ReopenTasksPrompt";
import { TaskCard } from "@/components/task/TaskCard";
import { TaskEvidence } from "@/components/task/TaskEvidence";
import { TaskKanban } from "@/components/task/TaskKanban";
import { TaskTable } from "@/components/task/TaskTable";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { DCC_CHECKLIST } from "@/config/dcc";
import { useLocaleStore } from "@/i18n";
import { MainLayout } from "@/layouts/MainLayout";
import { CreateDmp } from "@/pages/createDMP/CreateDmp";
import { DccChecklist } from "@/pages/dcc/DccChecklist";
import { Notifications } from "@/pages/notifications/Notifications";
import { ReviewDetail } from "@/pages/review/ReviewDetail";
import { Upload } from "@/pages/upload/Upload";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import * as serverSync from "@/store/serverSync";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Every screen that shows a notice once something finishes: started by u1,
 * finished after u2 took over the tab, it says nothing to u2 and sends
 * nothing more as u2. The change is made with the screen still up, as when
 * a refreshed session turns out to be someone else's: nothing here may rely
 * on the page having gone. Each case has a control with no change of
 * person, where the notice does show.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const refused = (code = "internal") =>
  new ApiError({ status: 500, code, message: "The disk is full." });

let host: HTMLDivElement;
let root: Root;
let answer: ReturnType<typeof deferred<unknown>>;

const signIn = (userId: string | null, role = "researcher") =>
  useAuthStore.setState({
    userId,
    user: userId
      ? {
          user_id: userId,
          role,
          name: userId,
          surname: "",
          email: `${userId}@example.org`,
        }
      : null,
  } as never);
const titles = () => useToastStore.getState().toasts.map((t) => t.title);

const render = (ui: React.ReactElement, path = "/", at = "/") =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[at]}>
            <Routes>
              <Route path={path} element={ui} />
              <Route path="*" element={<p />} />
            </Routes>
          </MemoryRouter>
          <Toaster />
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const press = (el: Element | null | undefined) =>
  act(async () => {
    if (!el) throw new Error("nothing to press");
    (el as HTMLElement).click();
  });
/** The last button with this text or label: a dialog's comes after its page's. */
const button = (name: string) =>
  [...document.body.querySelectorAll("button")]
    .filter(
      (b) =>
        b.textContent?.trim() === name || b.getAttribute("aria-label") === name,
    )
    .at(-1);
const click = (name: string) => press(button(name));
const type = (el: Element | null, value: string) =>
  act(async () => {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el!.dispatchEvent(new Event("input", { bubbles: true }));
  });
const pick = (input: Element | null, name = "data.csv") =>
  act(async () => {
    Object.defineProperty(input, "files", {
      value: [new File(["x"], name)],
      configurable: true,
    });
    input!.dispatchEvent(new Event("change", { bubbles: true }));
  });

/** The next call of an API method waits for `answer`. */
const hold = <T extends object>(api: T, method: keyof T) =>
  (
    vi.spyOn(api, method as never) as unknown as {
      mockReturnValueOnce: (p: unknown) => ReturnType<typeof vi.fn>;
    }
  ).mockReturnValueOnce(answer.promise);

const task = (over: object = {}) =>
  ({
    task_id: "t1",
    dmp_id: "dmp-1",
    title: "Write dictionary",
    lifecycle_stage: "process",
    priority: "low",
    status: "todo",
    progress_percent: 0,
    checklist: [],
    evidence: { type: "none" },
    generated_by: "user",
    ...over,
  }) as never;
const file = {
  file_id: "f1",
  project_id: "p1",
  filename: "data.csv",
  purpose: "evidence",
  uploaded_at: new Date("2026-01-01"),
};
const version = (number: number, status: string) => ({
  number,
  status,
  edit_type: "major",
  changes: [],
  snapshot: { title: "Plan" },
  created_at: new Date("2026-01-01"),
  minor_edits: [],
});
const record = (over: object = {}) => ({
  dmp_id: "dmp-1",
  title: "Plan",
  description: "",
  status: "draft",
  plan_mode: "institutional",
  project_id: "p1",
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-02"),
  dataset_count: 0,
  contributor_count: 0,
  tasks_generated: false,
  versions: [],
  draft: { title: "Plan" },
  ...over,
});
const serverPlan = (title: string, draft_revision: number) =>
  ({
    object: "dmp",
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Plan",
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title },
    draft_revision,
    versions: [],
  }) as unknown as ServerDmp;

const evidence = () => render(<TaskEvidence task={task()} />);
const files = () => render(<FileList projectId="p1" />);
const removing = async () => {
  await files();
  await click("Remove data.csv");
  await click("Remove file");
};
const note = {
  notification_id: "n1",
  title: "Plan approved",
  message: "",
  type: "dmp_approved",
  created_at: new Date("2026-01-01"),
};
const notifications = async () => {
  vi.spyOn(notificationsApi, "list").mockResolvedValue({
    notifications: [note],
    unreadCount: 1,
  } as never);
  await render(<Notifications />);
};
const review = async () => {
  signIn("u1", "committee");
  useDmpStore.setState({
    dmps: [
      record({
        status: "approved",
        active_version: 1,
        versions: [version(1, "approved"), version(2, "pending")],
        review_snapshot: { title: "Plan" },
      }),
    ] as never,
    refreshDmp: vi.fn(async () => undefined),
  });
  await render(<ReviewDetail />, "/review/:dmpId", "/review/dmp-1");
};
const checklist = async () => {
  const item = DCC_CHECKLIST[0];
  useDmpStore.setState({
    status: "draft",
    coverage: "low",
    dmps: [record()],
  } as never);
  useProjectStore.setState({
    projects: [{ project_id: "p1", proposal_file_id: "f1" }],
  } as never);
  useDccStore.setState({
    dmpId: "dmp-1",
    load: vi.fn(async () => undefined),
    status: "ready",
    mode: "server",
    suggestions: {},
    freshFromAnalysis: true,
    answers: {
      [item.id]: {
        item_id: item.id,
        status: "answered",
        option_ids: [],
        other_text: "Shared openly",
        answered_by: "u1",
        answered_at: "2026-01-01T00:00:00.000Z",
      },
    },
  } as never);
  await render(<DccChecklist />, "/dmp/:dmpId/dcc", "/dmp/dmp-1/dcc");
};
const upload = async () => {
  await render(<Upload />, "/upload", "/upload?project=p1");
  await pick(document.querySelector("#proposal-upload"), "proposal.docx");
};

interface Site {
  /** Up to the request that waits for `answer`. */
  start: () => Promise<unknown>;
  settle: () => void;
  says: string;
  /** Something that must not be sent once someone else is signed in. */
  thenSends?: () => unknown;
}
const refuse = () => answer.reject(refused());

const sites: Record<string, Site> = {
  "task card, closed": {
    start: async () => {
      hold(tasksApi, "complete");
      await render(<TaskCard task={task()} onEdit={() => {}} />);
      await click("Mark Write dictionary done");
    },
    settle: () => answer.resolve(task({ status: "done" })),
    says: "Task closed",
  },
  "task table, closed": {
    start: async () => {
      hold(tasksApi, "complete");
      await render(
        <TaskTable
          tasks={[task()]}
          onEdit={() => {}}
          sort="due"
          onSortChange={() => {}}
          descending={false}
          onDescendingChange={() => {}}
        />,
      );
      await press(document.querySelector("td:first-child button"));
    },
    settle: () => answer.resolve(task({ status: "done" })),
    says: "Task closed",
  },
  "task board, refused for want of evidence": {
    start: async () => {
      hold(tasksApi, "complete");
      await render(<TaskKanban tasks={[task()]} onEdit={() => {}} />);
      const card = document.querySelector('[draggable="true"]')!;
      const columns = card.parentElement!.parentElement!.children;
      await act(async () => {
        card.dispatchEvent(new Event("dragstart", { bubbles: true }));
      });
      await act(async () => {
        columns[2].dispatchEvent(new Event("drop", { bubbles: true }));
      });
    },
    settle: () => answer.reject(refused("evidence_required")),
    says: "Evidence needed first",
  },
  "task evidence, closed": {
    start: async () => {
      hold(tasksApi, "complete");
      await evidence();
      await click("Mark task done");
    },
    settle: () => answer.resolve(task({ status: "done" })),
    says: "Task closed",
  },
  "task evidence, refused for want of evidence": {
    start: async () => {
      hold(tasksApi, "complete");
      await evidence();
      await click("Mark task done");
    },
    settle: () => answer.reject(refused("evidence_required")),
    says: "Evidence needed first",
  },
  "task evidence, file attached": {
    start: async () => {
      hold(fileApi, "upload");
      vi.spyOn(tasksApi, "setEvidence").mockResolvedValue(task());
      await evidence();
      await pick(document.querySelector('input[type="file"]'));
    },
    settle: () => answer.resolve(file),
    says: "data.csv attached",
    thenSends: () => tasksApi.setEvidence,
  },
  "task evidence, steps drafted": {
    start: async () => {
      hold(aiResults, "draftChecklist");
      vi.spyOn(tasksApi, "replaceChecklist").mockResolvedValue(task());
      await evidence();
      await click("Redraft steps");
    },
    settle: () =>
      answer.resolve({
        steps: ["One"],
        result: { usage: { input_tokens: 1, output_tokens: 1 } },
      }),
    says: "1 steps drafted",
    thenSends: () => tasksApi.replaceChecklist,
  },
  "task evidence, no steps came back": {
    start: async () => {
      hold(aiResults, "draftChecklist");
      await evidence();
      await click("Redraft steps");
    },
    settle: () =>
      answer.resolve({
        steps: [],
        result: { usage: { input_tokens: 1, output_tokens: 1 } },
      }),
    says: "No steps came back",
  },
  "task evidence, drafting failed": {
    start: async () => {
      hold(aiResults, "draftChecklist");
      await evidence();
      await click("Redraft steps");
    },
    settle: refuse,
    says: "Couldn't draft the steps",
  },
  "tasks reopened": {
    start: async () => {
      hold(tasksApi, "acceptOffer");
      vi.spyOn(tasksApi, "list").mockResolvedValue([]);
      useDmpStore.setState({ openDmpId: "dmp-1" });
      useTaskStore.setState({
        reopenOffers: [
          {
            offer_id: "o1",
            dmp_id: "dmp-1",
            created_at: new Date(),
            items: [
              {
                task_id: "t1",
                title: "T",
                output_title: "O",
                restore_to: "todo",
                relink_to: "",
                relinked: false,
              },
            ],
          },
        ],
      } as never);
      await render(<ReopenTasksPrompt />);
      await press(document.querySelector('input[type="checkbox"]'));
      await click("Reopen 1 selected");
    },
    settle: () => answer.resolve({ reopened: 1 }),
    says: "1 task reopened",
  },
  "file uploaded": {
    start: async () => {
      hold(fileApi, "upload");
      await files();
      await pick(document.querySelector('input[type="file"]'));
    },
    settle: () => answer.resolve({ ...file, file_id: "f2" }),
    says: "data.csv uploaded",
  },
  "file download failed": {
    start: async () => {
      hold(fileApi, "download");
      await files();
      await click("Download data.csv");
    },
    settle: refuse,
    says: "Couldn't download data.csv",
  },
  "file with no copy to download": {
    start: async () => {
      hold(fileApi, "download");
      await files();
      await click("Download data.csv");
    },
    settle: () => answer.resolve(""),
    says: "No local copy available",
  },
  "file removed": {
    start: async () => {
      hold(fileApi, "remove");
      await removing();
    },
    settle: () => answer.resolve(undefined),
    says: "data.csv removed",
  },
  "file not removed": {
    start: async () => {
      hold(fileApi, "remove");
      await removing();
    },
    settle: refuse,
    says: "data.csv wasn't removed",
  },
  "file in use, offering to archive it": {
    start: async () => {
      hold(fileApi, "remove");
      await removing();
    },
    settle: () => answer.reject(refused("file_in_use")),
    says: "data.csv is a task's evidence",
  },
  "file archived from a notice's button": {
    start: async () => {
      vi.spyOn(fileApi, "remove").mockRejectedValueOnce(refused("file_in_use"));
      hold(projectsApi, "archive");
      await removing();
      await click("Archive");
    },
    settle: () => answer.resolve({ ...file, archived_at: new Date() }),
    says: "data.csv archived",
  },
  "project not created": {
    start: async () => {
      hold(projectsApi, "create");
      await render(<CreateProjectDialog open onOpenChange={() => {}} />);
      await type(document.querySelector("#project-name"), "Reef");
      await click("Create project");
    },
    settle: refuse,
    says: "Project not created",
  },
  "conflict applied": {
    start: async () => {
      vi.spyOn(dmpsApi, "get").mockResolvedValue(serverPlan("Before", 3));
      useDmpStore.getState().openDmp("dmp-1");
      await vi.waitFor(() =>
        expect(useDmpStore.getState().opening).toBe(false),
      );
      const save = vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(
        new ApiError({
          status: 409,
          code: "draft_conflict",
          message: "changed",
          details: { draft: { title: "Theirs" }, draft_revision: 7 },
        }),
      );
      useDmpStore.getState().setField("dmp-1", "title", "Mine");
      await useDmpStore.getState().flushDraft("dmp-1");
      save.mockReturnValueOnce(answer.promise as never);
      await render(<ConflictPanel />);
      await click("Keep mine");
      await click("Apply");
    },
    settle: () => answer.resolve({ draft_revision: 8, draft: {} }),
    says: "Your choices are saved",
  },
  "plan approved": {
    start: async () => {
      await review();
      useDmpStore.setState({ approveDmp: () => answer.promise as never });
      await click("Approve version 2");
      await click("Approve");
    },
    settle: () => answer.resolve(true),
    says: "Version 2 approved",
  },
  "plan sent back": {
    start: async () => {
      await review();
      useDmpStore.setState({ returnDmp: () => answer.promise as never });
      await type(document.querySelector("textarea"), "Add storage.");
      await click("Send back");
      await click("Send back");
    },
    settle: () => answer.resolve(true),
    says: "Version 2 sent back",
  },
  "draft archived": {
    start: async () => {
      hold(dmpsApi, "archive");
      useDmpStore.setState({
        dmps: [record()],
        openDmpId: "dmp-1",
        draft: { title: "Plan" },
        status: "draft",
        saveState: "saved",
      } as never);
      await render(<CreateDmp />, "/dmp/:dmpId/edit", "/dmp/dmp-1/edit");
      await click("Cancel");
      await click("Archive draft");
    },
    settle: () => answer.resolve(serverPlan("Plan", 3)),
    says: "Draft archived",
  },
  "notifications not marked read": {
    start: async () => {
      hold(notificationsApi, "markAllRead");
      await notifications();
      await click("Mark all read");
    },
    settle: refuse,
    says: "Couldn't mark them read",
  },
  "notification not deleted": {
    start: async () => {
      hold(notificationsApi, "remove");
      await notifications();
      await click("Dismiss Plan approved");
    },
    settle: refuse,
    says: "Couldn't delete it",
  },
  "notifications not cleared": {
    start: async () => {
      hold(notificationsApi, "removeAll");
      await notifications();
      await click("Clear all");
      await click("Clear all");
    },
    settle: refuse,
    says: "Couldn't clear them",
  },
  "the account's data not loaded": {
    start: async () => {
      vi.spyOn(notificationsApi, "list").mockResolvedValue({
        notifications: [],
        unreadCount: 0,
      });
      vi.spyOn(serverSync, "loadAccountData")
        .mockReturnValueOnce(answer.promise as never)
        .mockResolvedValue(undefined);
      await render(<MainLayout>Page</MainLayout>);
    },
    settle: refuse,
    says: "Couldn't load your data",
  },
  "checklist redraft failed": {
    start: async () => {
      await checklist();
      useDmpStore.setState({ analyzeProposal: () => answer.promise as never });
      await click("Have AI redraft the whole plan with these answers");
    },
    settle: refuse,
    says: "Couldn't redraft the plan",
  },
  "checklist suggestions failed": {
    start: async () => {
      hold(dccApi, "suggest");
      await checklist();
      await click("Get options from AI");
    },
    settle: refuse,
    says: "Couldn't suggest options",
  },
  "proposal analysis failed": {
    start: async () => {
      vi.spyOn(fileApi, "upload").mockResolvedValue(file as never);
      useDmpStore.setState({ analyzeProposal: () => answer.promise as never });
      await upload();
      await click("Analyze & generate DMP");
      await click("Analyze & generate");
    },
    settle: refuse,
    says: "Couldn't analyze the proposal",
  },
  "plan by hand not started, after its proposal uploaded": {
    start: async () => {
      hold(fileApi, "upload");
      vi.spyOn(dmpsApi, "create").mockRejectedValue(refused());
      await upload();
      await click("Skip AI and fill it in myself");
    },
    settle: () => answer.resolve(file),
    says: "Couldn't start a new plan",
    thenSends: () => dmpsApi.create,
  },
};

const stores = [
  useDmpStore,
  useDccStore,
  useProjectStore,
  useTaskStore,
  useQuotaStore,
  useNotificationStore,
] as unknown as {
  getState: () => object;
  setState: (s: object, replace: true) => void;
}[];
const asWere = stores.map((s) => ({ ...s.getState() }));

beforeEach(() => {
  localStorage.clear();
  answer = deferred();
  signIn("u1");
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useProjectStore.setState({
    projects: [{ project_id: "p1", project_name: "Reef" }],
    files: [file],
  } as never);
  useDmpStore.setState({ dmps: [record()] } as never);
  useQuotaStore.setState({
    hasTokensFor: () => true,
    tokensLeft: () => 100000,
    refresh: async () => undefined,
  } as never);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useDmpStore.getState().abandonUnsaved();
  signIn(null);
  stores.forEach((s, i) => s.setState(asWere[i], true));
  vi.restoreAllMocks();
});

describe("a notice for something u1 started", () => {
  const finish = (site: Site) =>
    act(async () => {
      site.settle();
      // Whatever it sets off settles before looking.
      await new Promise<void>((done) => setTimeout(done));
    });
  for (const [name, site] of Object.entries(sites)) {
    it(`${name}: control, u1 still here is told`, async () => {
      await site.start();
      expect(titles().filter((t) => t === site.says)).toEqual([]);
      await finish(site);
      expect(titles()).toEqual([site.says]);
      if (site.thenSends) expect(site.thenSends()).toHaveBeenCalledOnce();
    });
    it(`${name}: u2, signed in meanwhile, isn't`, async () => {
      await site.start();
      act(() => signIn("u2"));
      await finish(site);
      expect(titles()).toEqual([]);
      if (site.thenSends) expect(site.thenSends()).not.toHaveBeenCalled();
    });
  }
});

describe("a notice's button", () => {
  const show = async () => {
    const retry = vi.fn();
    await render(<p>Page</p>);
    act(() => {
      useToastStore.getState().toast({
        title: "u1's failure",
        action: { label: "Try again", onClick: retry },
      });
    });
    return retry;
  };
  it("control: runs what it says for the person it was offered to", async () => {
    const retry = await show();
    await click("Try again");
    expect(retry).toHaveBeenCalledOnce();
    expect(titles()).toEqual([]);
  });
  it("is gone from the page once someone else is signed in", async () => {
    const retry = await show();
    expect(button("Try again")).toBeDefined();
    act(() => signIn("u2"));
    expect(button("Try again")).toBeUndefined();
    expect(document.body.textContent).not.toContain("u1's failure");
    expect(retry).not.toHaveBeenCalled();
  });
  it("in the whole app: not on the page once signed out, nor for the next person", async () => {
    vi.spyOn(serverSync, "loadAccountData").mockResolvedValue(undefined);
    vi.spyOn(notificationsApi, "list").mockResolvedValue({
      notifications: [],
      unreadCount: 0,
    });
    await act(async () =>
      root.render(
        <HelmetProvider>
          <MemoryRouter initialEntries={["/help"]}>
            <App />
          </MemoryRouter>
        </HelmetProvider>,
      ),
    );
    const words = () => document.body.textContent;
    act(() => {
      useToastStore.getState().toast({ title: "u1's failure" });
    });
    expect(words()).toContain("u1's failure");
    await act(async () => signIn(null));
    expect(words()).not.toContain("u1's failure");
    await act(async () => signIn("u2"));
    expect(document.querySelector("main")).not.toBeNull();
    expect(words()).not.toContain("u1's failure");
  });
});
