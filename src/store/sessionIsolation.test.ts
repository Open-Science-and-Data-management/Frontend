import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/dccApi", () => ({
  dccApi: {
    load: vi.fn(),
    save: vi.fn(),
    clear: vi.fn(),
    currentMode: vi.fn(() => "server"),
    suggest: vi.fn(),
  },
}));

import * as aiStream from "@/api/aiStream";
import { aiThreadApi } from "@/api/aiThreadApi";
import { dccApi } from "@/api/dccApi";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { fileApi } from "@/api/fileApi";
import { http } from "@/api/http";
import { notificationsApi } from "@/api/notificationsApi";
import { projectsApi } from "@/api/projectsApi";
import { tasksApi } from "@/api/tasksApi";
import { useAiThread } from "@/store/aiThread";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import {
  createProjectOnServer,
  loadAccountData,
  loadProjectsFromServer,
} from "@/store/serverSync";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Audit F-2 (Phase 2): an answer to a request made for one signed-in person
 * never lands in the stores after another has signed in on the same tab.
 * Each test starts a request as u1, holds its answer, signs u1 out and u2
 * in, then lets the answer arrive.
 */

const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

/** Signs `userId` in (or out), the way the app does: through the auth store. */
const signIn = (userId: string | null) =>
  useAuthStore.setState({
    userId,
    user: userId
      ? ({
          user_id: userId,
          role: "researcher",
          name: userId,
          surname: "",
        } as never)
      : null,
  });
/** u1 signs out; u2 signs in on the same tab. */
const switchToU2 = () => {
  signIn(null);
  signIn("u2");
};

const plan = (
  dmp_id: string,
  title: string,
  extra: Partial<ServerDmp> = {},
): ServerDmp =>
  ({
    object: "dmp",
    dmp_id,
    project_id: "p1",
    title,
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title },
    draft_revision: 3,
    versions: [],
    ...extra,
  }) as unknown as ServerDmp;

const task = (task_id: string, dmp_id: string, title: string) =>
  ({
    task_id,
    dmp_id,
    title,
    status: "todo",
    lifecycle_stage: "collect",
    priority: "medium",
    checklist: [],
    created_at: new Date("2025-01-01"),
    updated_at: new Date("2025-01-01"),
  }) as never;

beforeEach(() => {
  localStorage.clear();
  signIn("u1");
});

afterEach(() => {
  useDmpStore.getState().abandonUnsaved();
  signIn(null);
  vi.restoreAllMocks();
});

describe("the plan library (F-2)", () => {
  it("a library list for u1 arriving after u2 signed in is dropped; u2's own list loads", async () => {
    const forU1 = deferred<ServerDmp[]>();
    vi.spyOn(dmpsApi, "list")
      .mockReturnValueOnce(forU1.promise)
      .mockResolvedValueOnce([]);
    const loading = useDmpStore.getState().loadLibrary();
    switchToU2();
    forU1.resolve([plan("dmp-u1", "u1's private plan")]);
    await loading;
    expect(useDmpStore.getState().dmps).toEqual([]);
    expect(useDmpStore.getState().libraryStatus).toBe("idle");

    vi.mocked(dmpsApi.list).mockResolvedValue([plan("dmp-u2", "u2's plan")]);
    await useDmpStore.getState().loadLibrary();
    expect(useDmpStore.getState().dmps.map((d) => d.title)).toEqual([
      "u2's plan",
      "u2's plan",
    ]);
  });

  it("a library list for u1 failing after u2 signed in doesn't mark u2's library as failed", async () => {
    const forU1 = deferred<ServerDmp[]>();
    vi.spyOn(dmpsApi, "list").mockReturnValue(forU1.promise);
    const loading = useDmpStore.getState().loadLibrary();
    switchToU2();
    forU1.reject(Object.assign(new Error("signed out"), { status: 401 }));
    await expect(loading).resolves.toBeUndefined();
    expect(useDmpStore.getState().libraryStatus).toBe("idle");
  });

  it("one plan fetched for u1, arriving after u2 signed in, isn't added", async () => {
    const got = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "get").mockReturnValueOnce(got.promise);
    const refreshing = useDmpStore.getState().refreshDmp("dmp-u1");
    switchToU2();
    got.resolve(plan("dmp-u1", "u1's private plan"));
    expect(await refreshing).toBeUndefined();
    expect(useDmpStore.getState().dmps).toEqual([]);
  });

  it("u1's plan opening when u2 signs in: neither the plan nor its failure shows for u2", async () => {
    const got = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "get").mockReturnValueOnce(got.promise);
    useDmpStore.getState().openDmp("dmp-u1");
    switchToU2();
    got.reject(Object.assign(new Error("signed out"), { status: 401 }));
    await vi.waitFor(() => expect(dmpsApi.get).toHaveBeenCalled());
    await Promise.resolve();
    await new Promise<void>((r) => queueMicrotask(r));
    const s = useDmpStore.getState();
    expect(s.openDmpId).toBeNull();
    expect(s.openError).toBeNull();
    expect(s.dmps).toEqual([]);
  });

  it("a plan u1 started by hand isn't opened, or listed, for u2", async () => {
    const created = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "create").mockReturnValueOnce(created.promise);
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      plan("dmp-new", "u1's new plan"),
    );
    const starting = useDmpStore.getState().startManual("p1");
    switchToU2();
    created.resolve(
      plan("dmp-new", "u1's new plan", {
        draft: { title: "u1's new plan", language: "th" },
      }),
    );
    expect(await starting).toBeUndefined();
    expect(useDmpStore.getState().openDmpId).toBeNull();
    expect(useDmpStore.getState().dmps).toEqual([]);
  });

  it("a plan u1's proposal analysis made isn't opened, or listed, for u2", async () => {
    const run =
      deferred<Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValueOnce(
      run.promise,
    );
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      plan("dmp-new", "u1's analysed plan"),
    );
    vi.spyOn(dmpsApi, "list").mockResolvedValue([
      plan("dmp-new", "u1's analysed plan"),
    ]);
    const analysing = useDmpStore
      .getState()
      .analyzeProposal({ projectId: "p1", fileId: "f1" });
    switchToU2();
    run.resolve({ dmpId: "dmp-new" } as never);
    const result = await analysing;
    expect(result.opened).toBe(false);
    expect(dmpsApi.get).not.toHaveBeenCalled();
    expect(dmpsApi.list).not.toHaveBeenCalled();
    expect(useDmpStore.getState().openDmpId).toBeNull();
    expect(useDmpStore.getState().dmps).toEqual([]);
  });

  it("u1's unarchive answering after u2 signed in isn't listed", async () => {
    const back = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "unarchive").mockReturnValueOnce(back.promise);
    const unarchiving = useDmpStore.getState().unarchiveDmp("dmp-u1");
    switchToU2();
    back.resolve(plan("dmp-u1", "u1's private plan"));
    await unarchiving;
    expect(useDmpStore.getState().dmps).toEqual([]);
  });

  it("u1's archive answering after u2 signed in isn't listed", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      plan("dmp-u1", "u1's private plan"),
    );
    useDmpStore.getState().openDmp("dmp-u1");
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    const archived = deferred<ServerDmp>();
    vi.spyOn(dmpsApi, "archive").mockReturnValueOnce(archived.promise);
    const closing = useDmpStore.getState().closeDraft("dmp-u1");
    await vi.waitFor(() => expect(dmpsApi.archive).toHaveBeenCalled());
    switchToU2();
    archived.resolve(
      plan("dmp-u1", "u1's private plan", {
        archived_at: "2025-01-05T00:00:00.000Z",
      }),
    );
    await closing;
    expect(useDmpStore.getState().dmps).toEqual([]);
  });
});

describe("tasks (F-2)", () => {
  beforeEach(() =>
    useTaskStore.setState({ tasks: [], loadedFor: {}, reopenOffers: [] }),
  );

  it("a plan's tasks loaded for u1 aren't shown to u2", async () => {
    const got = deferred<unknown>();
    vi.spyOn(tasksApi, "list").mockReturnValueOnce(got.promise as never);
    const loading = useTaskStore.getState().loadForPlans(["dmp-u1"]);
    switchToU2();
    got.resolve([task("t1", "dmp-u1", "u1's task")]);
    await loading;
    expect(useTaskStore.getState().tasks).toEqual([]);
    expect(useTaskStore.getState().loadedFor).toEqual({});
  });

  it("generated tasks saved for u1 aren't shown to u2", async () => {
    vi.spyOn(tasksApi, "createGenerated").mockResolvedValue({} as never);
    const got = deferred<unknown>();
    vi.spyOn(tasksApi, "list").mockReturnValueOnce(got.promise as never);
    const adding = useTaskStore.getState().addGeneratedTasks("dmp-u1", []);
    await vi.waitFor(() => expect(tasksApi.list).toHaveBeenCalled());
    switchToU2();
    got.resolve([task("t1", "dmp-u1", "u1's task")]);
    await adding;
    expect(useTaskStore.getState().tasks).toEqual([]);
  });

  it("a task u1 created, or changed, answering after u2 signed in isn't shown", async () => {
    const created = deferred<unknown>();
    vi.spyOn(tasksApi, "create").mockReturnValueOnce(created.promise as never);
    const adding = useTaskStore
      .getState()
      .addTask({ dmp_id: "dmp-u1", title: "u1's task" } as never);
    useTaskStore.setState({ tasks: [task("t2", "dmp-u1", "u1's other task")] });
    const updated = deferred<unknown>();
    vi.spyOn(tasksApi, "update").mockReturnValueOnce(updated.promise as never);
    const updating = useTaskStore
      .getState()
      .updateTask("t2", { title: "renamed" } as never);
    const completed = deferred<unknown>();
    vi.spyOn(tasksApi, "complete").mockReturnValueOnce(
      completed.promise as never,
    );
    const completing = useTaskStore.getState().completeTask("t2");
    switchToU2();
    created.resolve(task("t1", "dmp-u1", "u1's task"));
    updated.resolve(task("t2", "dmp-u1", "renamed"));
    completed.resolve(task("t2", "dmp-u1", "renamed"));
    await Promise.all([adding, updating, completing]);
    expect(useTaskStore.getState().tasks).toEqual([]);
  });

  it("u1's reopen offers aren't shown to u2", async () => {
    const got = deferred<unknown[]>();
    vi.spyOn(tasksApi, "reopenOffers").mockReturnValueOnce(
      got.promise as never,
    );
    const loading = useTaskStore.getState().loadReopenOffers("dmp-u1");
    switchToU2();
    got.resolve([
      {
        offer_id: "o1",
        dmp_id: "dmp-u1",
        tasks: [],
        created_at: "2025-01-01T00:00:00.000Z",
      },
    ]);
    await loading;
    expect(useTaskStore.getState().reopenOffers).toEqual([]);
  });
});

describe("AI history (F-2)", () => {
  it("a page of u1's thread arriving after u2 signed in isn't kept", async () => {
    const page = deferred<Awaited<ReturnType<typeof aiThreadApi.list>>>();
    vi.spyOn(aiThreadApi, "list").mockReturnValueOnce(page.promise);
    const loading = useAiThread.getState().load("dmp-u1");
    switchToU2();
    page.resolve({
      entries: [
        { entry_id: "e1", kind: "user", text: "u1's question" },
      ] as never,
      hasMore: false,
    });
    await loading;
    const s = useAiThread.getState();
    expect(s.raw).toEqual({});
    expect(s.threads).toEqual({});
    expect(s.paging).toEqual({});
  });
});

describe("notifications and quota (F-2)", () => {
  it("u1's notifications arriving after u2 signed in are dropped; u2's load", async () => {
    const forU1 = deferred<Awaited<ReturnType<typeof notificationsApi.list>>>();
    vi.spyOn(notificationsApi, "list")
      .mockReturnValueOnce(forU1.promise)
      .mockResolvedValueOnce({
        notifications: [{ notification_id: "n2", title: "for u2" }] as never,
        unreadCount: 1,
      });
    const loading = useNotificationStore.getState().load();
    switchToU2();
    forU1.resolve({
      notifications: [{ notification_id: "n1", title: "for u1" }] as never,
      unreadCount: 7,
    });
    await loading;
    expect(useNotificationStore.getState().notifications).toEqual([]);
    expect(useNotificationStore.getState().unread).toBe(0);

    await useNotificationStore.getState().load();
    expect(
      useNotificationStore
        .getState()
        .notifications.map((n) => n.notification_id),
    ).toEqual(["n2"]);
  });

  it("u1's quota arriving after u2 signed in is dropped; u2 gets their own, not u1's request", async () => {
    const forU1 = deferred<unknown>();
    const get = vi
      .spyOn(http, "get")
      .mockReturnValueOnce(forU1.promise as never)
      .mockResolvedValueOnce({
        limit: 200,
        used: 20,
        resets_at: null,
      } as never);
    const u1 = useQuotaStore.getState().refresh();
    switchToU2();
    const u2 = useQuotaStore.getState().refresh();
    expect(get).toHaveBeenCalledTimes(2);
    await u2;
    forU1.resolve({ limit: 100_000, used: 99_000, resets_at: null });
    await u1;
    expect(useQuotaStore.getState().quota).toMatchObject({
      limit: 200,
      used: 20,
    });
  });
});

describe("projects and the account load (F-2)", () => {
  beforeEach(() =>
    useProjectStore.setState({
      projects: [],
      files: [],
      members: [],
      users: [],
    }),
  );

  it("u1's project load still running isn't handed to u2; u2 gets their own", async () => {
    const forU1 = deferred<unknown[]>();
    vi.spyOn(projectsApi, "list")
      .mockReturnValueOnce(forU1.promise as never)
      .mockResolvedValueOnce([
        { project_id: "p2", project_name: "u2's project" },
      ] as never);
    vi.spyOn(projectsApi, "members").mockResolvedValue([]);
    vi.spyOn(projectsApi, "files").mockResolvedValue([]);
    const u1 = loadProjectsFromServer();
    switchToU2();
    const u2 = loadProjectsFromServer();
    // u2's load is its own request, not u1's still running.
    await vi.waitFor(() => expect(projectsApi.list).toHaveBeenCalledTimes(2));
    await u2;
    forU1.resolve([{ project_id: "p1", project_name: "u1's project" }]);
    await u1;
    expect(
      useProjectStore.getState().projects.map((p) => p.project_name),
    ).toEqual(["u2's project"]);
  });

  it("a project u1 created isn't added for u2", async () => {
    const created = deferred<unknown>();
    vi.spyOn(projectsApi, "create").mockReturnValueOnce(
      created.promise as never,
    );
    vi.spyOn(projectsApi, "members").mockResolvedValue([]);
    const creating = createProjectOnServer({ project_name: "u1's project" });
    switchToU2();
    created.resolve({ project_id: "p1", project_name: "u1's project" });
    await creating;
    expect(useProjectStore.getState().projects).toEqual([]);
  });

  it("a file u1 uploaded isn't added for u2", async () => {
    const uploaded = deferred<unknown>();
    vi.spyOn(fileApi, "upload").mockReturnValueOnce(uploaded.promise as never);
    const uploading = useProjectStore
      .getState()
      .uploadFile({
        file: new File(["x"], "a.pdf"),
        projectId: "p1",
        purpose: "proposal",
      } as never);
    switchToU2();
    uploaded.resolve({
      file_id: "f1",
      project_id: "p1",
      purpose: "proposal",
      filename: "u1's proposal.pdf",
    });
    await uploading;
    expect(useProjectStore.getState().files).toEqual([]);
    expect(useProjectStore.getState().uploadingFor).toBeNull();
  });

  it("u1's account load stops once u2 signs in: no plans or tasks of u1's are fetched into u2's tab", async () => {
    vi.spyOn(useAuthStore.getState(), "restore").mockResolvedValue(undefined);
    const projects = deferred<unknown[]>();
    vi.spyOn(projectsApi, "list").mockReturnValueOnce(
      projects.promise as never,
    );
    vi.spyOn(projectsApi, "members").mockResolvedValue([]);
    vi.spyOn(projectsApi, "files").mockResolvedValue([]);
    const list = vi
      .spyOn(dmpsApi, "list")
      .mockResolvedValue([plan("dmp-u1", "u1's private plan")]);
    const tasks = vi.spyOn(tasksApi, "list").mockResolvedValue([]);
    const loading = loadAccountData();
    await vi.waitFor(() => expect(projectsApi.list).toHaveBeenCalled());
    switchToU2();
    projects.resolve([{ project_id: "p1", project_name: "u1's project" }]);
    await loading;
    expect(list).not.toHaveBeenCalled();
    expect(tasks).not.toHaveBeenCalled();
    expect(useProjectStore.getState().projects).toEqual([]);
    expect(useDmpStore.getState().dmps).toEqual([]);
  });
});

describe("stores that had no cleanup on a change of person (F-2)", () => {
  it("the checklist forgets u1's plan and answers, and drops a load still running", async () => {
    useDccStore.setState({
      dmpId: "dmp-u1",
      answers: { "4.1": { item_id: "4.1" } as never },
      status: "ready",
    });
    const loaded = deferred<unknown>();
    vi.mocked(dccApi.load).mockReturnValueOnce(loaded.promise as never);
    const loading = useDccStore.getState().load("dmp-u1b");
    switchToU2();
    expect(useDccStore.getState()).toMatchObject({
      dmpId: null,
      answers: {},
      suggestions: {},
      status: "idle",
    });
    loaded.resolve({
      mode: "server",
      answers: [{ item_id: "4.2" }],
      suggestions: [],
    });
    await loading;
    expect(useDccStore.getState()).toMatchObject({
      dmpId: null,
      answers: {},
      status: "idle",
    });
  });

  it("u1's chat question still running is stopped, and nothing of it is kept for u2", async () => {
    let signal: AbortSignal | undefined;
    const answer = deferred<unknown>();
    vi.spyOn(aiStream, "runAiAction").mockImplementationOnce(
      (_scope, _kind, _body, opts) => {
        signal = (opts as { signal?: AbortSignal }).signal;
        return answer.promise as never;
      },
    );
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
    const sending = useChatStore.getState().send("dmp-u1", "u1's question");
    await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalled());
    expect(useChatStore.getState().isThinking).toBe(true);
    switchToU2();
    expect(signal?.aborted).toBe(true);
    expect(useChatStore.getState()).toMatchObject({
      isThinking: false,
      pendingTicket: null,
    });
    answer.reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    await sending;
    expect(useAiThread.getState().threads).toEqual({});
    expect(useChatStore.getState()).toMatchObject({
      isThinking: false,
      pendingTicket: null,
    });
  });
});

describe("the rest of the late answers (F-2)", () => {
  it("u1's thread entries aren't drawn for u2 when the switch comes while they're being drawn", async () => {
    vi.spyOn(aiThreadApi, "list").mockResolvedValueOnce({
      entries: [
        { entry_id: "e1", kind: "user", text: "u1's question" },
      ] as never,
      hasMore: false,
    });
    // The switch lands after the page is in, while it's turned into entries.
    vi.spyOn(useDmpStore.getState(), "draftFor").mockImplementation(() => {
      switchToU2();
      return {};
    });
    await useAiThread.getState().load("dmp-u1");
    expect(useAiThread.getState().threads).toEqual({});
  });

  it("u1's chat finishing late doesn't end u2's own question", async () => {
    const forU1 = deferred<unknown>();
    const forU2 = deferred<unknown>();
    vi.spyOn(aiStream, "runAiAction")
      .mockReturnValueOnce(forU1.promise as never)
      .mockReturnValueOnce(forU2.promise as never);
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
    const u1 = useChatStore.getState().send("dmp-u1", "u1's question");
    await vi.waitFor(() =>
      expect(aiStream.runAiAction).toHaveBeenCalledTimes(1),
    );
    switchToU2();
    const u2 = useChatStore.getState().send("dmp-u2", "u2's question");
    await vi.waitFor(() =>
      expect(aiStream.runAiAction).toHaveBeenCalledTimes(2),
    );
    forU1.resolve({});
    await u1;
    expect(useChatStore.getState().isThinking).toBe(true);
    expect(useChatStore.getState().pendingTicket?.scope).toBe("dmp-u2");
    forU2.resolve({});
    await u2;
    expect(useChatStore.getState().isThinking).toBe(false);
  });

  it("u1's suggestions failing late don't end u2's question or show u1's error", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(
      plan("dmp-u1", "u1's plan", {
        draft: { title: "u1's plan", description: "Some text" },
      }),
    );
    useDmpStore.getState().openDmp("dmp-u1");
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    const forU1 = deferred<unknown>();
    const forU2 = deferred<unknown>();
    vi.spyOn(aiStream, "runAiAction")
      .mockReturnValueOnce(forU1.promise as never)
      .mockReturnValueOnce(forU2.promise as never);
    vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
    const toast = vi.spyOn(
      await import("@/store/toastStore").then((m) =>
        m.useToastStore.getState(),
      ),
      "toast",
    );
    const u1 = useChatStore
      .getState()
      .suggestChanges({
        dmpId: "dmp-u1",
        source: "current",
        direction: "",
        targetIds: ["dmp:description"],
      });
    await vi.waitFor(() =>
      expect(aiStream.runAiAction).toHaveBeenCalledTimes(1),
    );
    switchToU2();
    const u2 = useChatStore.getState().send("dmp-u2", "u2's question");
    await vi.waitFor(() =>
      expect(aiStream.runAiAction).toHaveBeenCalledTimes(2),
    );
    forU1.reject(new Error("unauthorized"));
    expect(await u1).toBeNull();
    expect(toast).not.toHaveBeenCalled();
    expect(useChatStore.getState().isThinking).toBe(true);
    forU2.resolve({});
    await u2;
  });

  it("a file u1 archived or removed doesn't change u2's files", async () => {
    useProjectStore.setState({ files: [], projects: [] });
    const archived = deferred<unknown>();
    vi.spyOn(projectsApi, "archive").mockReturnValueOnce(
      archived.promise as never,
    );
    const removed = deferred<void>();
    vi.spyOn(fileApi, "remove").mockReturnValueOnce(removed.promise);
    const { archiveFileOnServer } = await import("@/store/serverSync");
    const archiving = archiveFileOnServer("f1");
    const removing = useProjectStore.getState().removeFile("f2");
    switchToU2();
    // u2's own files, loaded meanwhile.
    useProjectStore.setState({
      files: [
        { file_id: "f1", project_id: "p2" } as never,
        { file_id: "f2", project_id: "p2" } as never,
      ],
      projects: [{ project_id: "p2", proposal_file_id: "f2" } as never],
    });
    archived.resolve({
      file_id: "f1",
      project_id: "p1",
      archived_at: new Date(),
    });
    removed.resolve();
    await Promise.all([archiving, removing]);
    expect(useProjectStore.getState().files).toEqual([
      { file_id: "f1", project_id: "p2" },
      { file_id: "f2", project_id: "p2" },
    ]);
    expect(useProjectStore.getState().projects).toEqual([
      { project_id: "p2", proposal_file_id: "f2" },
    ]);
  });

  it("a reviewer's account load stops once someone else signs in", async () => {
    useAuthStore.setState({
      userId: "r1",
      user: {
        user_id: "r1",
        role: "committee",
        name: "r1",
        surname: "",
      } as never,
    });
    vi.spyOn(useAuthStore.getState(), "restore").mockResolvedValue(undefined);
    vi.spyOn(projectsApi, "list").mockResolvedValueOnce([
      { project_id: "p1", project_name: "r1's project" },
    ] as never);
    vi.spyOn(projectsApi, "members").mockResolvedValue([]);
    vi.spyOn(projectsApi, "files").mockResolvedValue([]);
    const plans = deferred<ServerDmp[]>();
    vi.spyOn(dmpsApi, "list").mockReturnValueOnce(plans.promise);
    const tasks = vi.spyOn(tasksApi, "list").mockResolvedValue([]);
    const loading = loadAccountData();
    await vi.waitFor(() => expect(dmpsApi.list).toHaveBeenCalled());
    switchToU2();
    plans.resolve([plan("dmp-r", "a plan r1 reviews")]);
    await loading;
    expect(useDmpStore.getState().dmps).toEqual([]);
    expect(tasks).not.toHaveBeenCalled();
  });

  it("the editor's other per-person state is cleared too", async () => {
    useDmpStore.setState({
      regenerating: { "dmp-u1": { description: true } },
      opening: true,
      openError: { dmpId: "dmp-u1", kind: "failed" },
      heldBack: [{ field: "x" } as never],
      tasksGenerated: true,
    });
    switchToU2();
    expect(useDmpStore.getState()).toMatchObject({
      regenerating: {},
      opening: false,
      openError: null,
      heldBack: [],
      tasksGenerated: false,
    });
  });
});

describe("who is signed in (F-2)", () => {
  it("a profile read for u1 answering after u1 signed out doesn't sign u1 back in", async () => {
    const { authApi } = await import("@/api/authApi");
    const me = deferred<unknown>();
    vi.spyOn(authApi, "me").mockReturnValueOnce(me.promise as never);
    const restoring = useAuthStore.getState().restore();
    signIn(null);
    me.resolve({ user_id: "u1", role: "researcher", name: "u1", surname: "" });
    await restoring;
    expect(useAuthStore.getState().userId).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("…or replace u2, who signed in meanwhile", async () => {
    const { authApi } = await import("@/api/authApi");
    const me = deferred<unknown>();
    vi.spyOn(authApi, "me").mockReturnValueOnce(me.promise as never);
    const restoring = useAuthStore.getState().restore();
    switchToU2();
    me.resolve({ user_id: "u1", role: "researcher", name: "u1", surname: "" });
    await restoring;
    expect(useAuthStore.getState().userId).toBe("u2");
    expect(useAuthStore.getState().user?.user_id).toBe("u2");
  });
});

describe("u1's work finishing after u2 signed in (R-1/R-2, Phase 5)", () => {
  const titles = () => useToastStore.getState().toasts.map((t) => t.title);
  /** u1 has plan dmp-1 open, nothing unsaved. */
  const openAsU1 = async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue(plan("dmp-1", "Plan of u1"));
    useDmpStore.getState().openDmp("dmp-1");
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    vi.mocked(dmpsApi.get).mockClear();
    useToastStore.setState({ toasts: [] });
  };

  describe("submit and finalize", () => {
    it("control: with no change of person, a submit refreshes the plan and reports success", async () => {
      await openAsU1();
      vi.spyOn(dmpsApi, "submit").mockResolvedValueOnce(plan("dmp-1", "Plan of u1"));
      expect(await useDmpStore.getState().submitForApproval("dmp-1")).toBe(true);
      expect(vi.mocked(dmpsApi.get).mock.calls[0]?.[0]).toBe("dmp-1");
    });

    for (const action of ["submitForApproval", "finalize"] as const) {
      it(`${action} accepted after u2 signed in: not reported as done or failed, and no refetch as u2`, async () => {
        await openAsU1();
        const answer = deferred<ServerDmp>();
        vi.spyOn(dmpsApi, action === "submitForApproval" ? "submit" : "finalize").mockReturnValueOnce(
          answer.promise as never,
        );
        const acting = useDmpStore.getState()[action]("dmp-1");
        await vi.waitFor(() =>
          expect(action === "submitForApproval" ? dmpsApi.submit : dmpsApi.finalize).toHaveBeenCalled(),
        );
        switchToU2();
        const library = useDmpStore.getState().dmps;
        answer.resolve(plan("dmp-1", "Plan of u1", { status: "pending" }));

        expect(await acting).toBe(false);
        expect(dmpsApi.get).not.toHaveBeenCalled();
        expect(titles()).toEqual([]);
        expect(useDmpStore.getState().dmps).toBe(library);
      });
    }

    it("a submit refused after u2 signed in: no error shown to u2, and no refetch as u2", async () => {
      await openAsU1();
      const answer = deferred<ServerDmp>();
      vi.spyOn(dmpsApi, "submit").mockReturnValueOnce(answer.promise);
      const acting = useDmpStore.getState().submitForApproval("dmp-1");
      await vi.waitFor(() => expect(dmpsApi.submit).toHaveBeenCalled());
      switchToU2();
      answer.reject(new Error("refused"));

      expect(await acting).toBe(false);
      expect(dmpsApi.get).not.toHaveBeenCalled();
      expect(titles()).toEqual([]);
    });

    it("u2 signing in while the plan is refetched after a refused submit: no error shown to u2", async () => {
      await openAsU1();
      vi.spyOn(dmpsApi, "submit").mockRejectedValueOnce(new Error("refused"));
      const refetch = deferred<ServerDmp>();
      vi.mocked(dmpsApi.get).mockReturnValueOnce(refetch.promise);
      const acting = useDmpStore.getState().submitForApproval("dmp-1");
      await vi.waitFor(() => expect(dmpsApi.get).toHaveBeenCalled());
      switchToU2();
      refetch.resolve(plan("dmp-1", "Plan of u1"));

      expect(await acting).toBe(false);
      expect(titles()).toEqual([]);
    });

    it("u2 signing in while the plan is refetched after the submit: not reported as done", async () => {
      await openAsU1();
      vi.spyOn(dmpsApi, "submit").mockResolvedValueOnce(plan("dmp-1", "Plan of u1"));
      const refetch = deferred<ServerDmp>();
      vi.mocked(dmpsApi.get).mockReturnValueOnce(refetch.promise);
      const acting = useDmpStore.getState().submitForApproval("dmp-1");
      await vi.waitFor(() => expect(dmpsApi.get).toHaveBeenCalled());
      switchToU2();
      refetch.resolve(plan("dmp-1", "Plan of u1", { status: "pending" }));

      expect(await acting).toBe(false);
      expect(titles()).toEqual([]);
    });
  });

  describe("rewording a field", () => {
    const start = async () => {
      await openAsU1();
      const reload = vi.spyOn(useAiThread.getState(), "reload").mockResolvedValue(undefined);
      const quota = vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
      const run = deferred<Awaited<ReturnType<typeof aiStream.runAiAction>>>();
      vi.spyOn(aiStream, "runAiAction").mockReturnValueOnce(run.promise);
      const regenerating = useDmpStore
        .getState()
        .regenerateField("dmp-1", "description", "Description", { kind: "formal" });
      await vi.waitFor(() => expect(aiStream.runAiAction).toHaveBeenCalled());
      return { reload, quota, run, regenerating };
    };

    it("control: with no change of person, the suggestion is loaded and announced", async () => {
      const { reload, quota, run, regenerating } = await start();
      run.resolve({} as never);
      await regenerating;
      expect(reload).toHaveBeenCalledWith("dmp-1");
      expect(quota).toHaveBeenCalled();
      expect(titles()).toEqual(["Description: suggestion ready"]);
    });

    it("finishing after u2 signed in: nothing loaded, shown, changed or asked for as u2", async () => {
      const { reload, quota, run, regenerating } = await start();
      switchToU2();
      const before = useDmpStore.getState().regenerating;
      quota.mockClear();
      run.resolve({} as never);
      await regenerating;

      expect(reload).not.toHaveBeenCalled();
      expect(quota).not.toHaveBeenCalled();
      expect(titles()).toEqual([]);
      expect(useDmpStore.getState().regenerating).toBe(before);
    });

    it("failing after u2 signed in: no error shown to u2", async () => {
      const { quota, run, regenerating } = await start();
      switchToU2();
      const before = useDmpStore.getState().regenerating;
      quota.mockClear();
      run.reject(new Error("offline"));
      await regenerating;

      expect(titles()).toEqual([]);
      expect(quota).not.toHaveBeenCalled();
      expect(useDmpStore.getState().regenerating).toBe(before);
    });

    it("u2 signing in while the suggestion is loaded: not announced", async () => {
      await openAsU1();
      const loading = deferred<void>();
      vi.spyOn(useAiThread.getState(), "reload").mockReturnValueOnce(loading.promise);
      vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
      vi.spyOn(aiStream, "runAiAction").mockResolvedValueOnce({} as never);
      const regenerating = useDmpStore
        .getState()
        .regenerateField("dmp-1", "description", "Description", { kind: "formal" });
      await vi.waitFor(() => expect(useAiThread.getState().reload).toHaveBeenCalled());
      switchToU2();
      loading.resolve();
      await regenerating;

      expect(titles()).toEqual([]);
    });
  });

  describe("saving generated tasks", () => {
    const start = async () => {
      useToastStore.setState({ toasts: [] });
      const made = deferred<unknown>();
      vi.spyOn(tasksApi, "createGenerated").mockReturnValueOnce(made.promise as never);
      vi.spyOn(tasksApi, "list").mockResolvedValue([task("t1", "dmp-1", "Back up")]);
      const saving = useTaskStore.getState().addGeneratedTasks("dmp-1", []);
      await vi.waitFor(() => expect(tasksApi.createGenerated).toHaveBeenCalled());
      return { made, saving };
    };

    it("control: with no change of person, the plan's tasks are reloaded and it reports success", async () => {
      const { made, saving } = await start();
      made.resolve({});
      expect(await saving).toBe(true);
      expect(tasksApi.list).toHaveBeenCalled();
    });

    it("saved after u2 signed in: not reported as done, nothing reloaded or shown as u2", async () => {
      const { made, saving } = await start();
      switchToU2();
      const tasks = useTaskStore.getState().tasks;
      made.resolve({});

      expect(await saving).toBe(false);
      expect(tasksApi.list).not.toHaveBeenCalled();
      expect(useTaskStore.getState().tasks).toBe(tasks);
      expect(titles()).toEqual([]);
    });

    it("failing after u2 signed in: no error shown to u2", async () => {
      const { made, saving } = await start();
      switchToU2();
      made.reject(new Error("offline"));

      expect(await saving).toBe(false);
      expect(titles()).toEqual([]);
    });

    it("u2 signing in while the tasks are reloaded: not reported as done", async () => {
      useToastStore.setState({ toasts: [] });
      vi.spyOn(tasksApi, "createGenerated").mockResolvedValueOnce({} as never);
      const listing = deferred<never[]>();
      vi.spyOn(tasksApi, "list").mockReturnValueOnce(listing.promise as never);
      const saving = useTaskStore.getState().addGeneratedTasks("dmp-1", []);
      await vi.waitFor(() => expect(tasksApi.list).toHaveBeenCalled());
      switchToU2();
      listing.resolve([]);

      expect(await saving).toBe(false);
      expect(titles()).toEqual([]);
    });
  });
});

describe("u1's regenerated tasks saved after u2 signed in (Phase 6)", () => {
  const titles = () => useToastStore.getState().toasts.map((t) => t.title);
  const start = async () => {
    useToastStore.setState({ toasts: [] });
    const made = deferred<unknown>();
    vi.spyOn(tasksApi, "createGenerated").mockReturnValueOnce(made.promise as never);
    vi.spyOn(tasksApi, "list").mockResolvedValue([task("t1", "dmp-1", "Back up")]);
    const saving = useTaskStore.getState().replaceGeneratedTasks("dmp-1", []);
    await vi.waitFor(() => expect(tasksApi.createGenerated).toHaveBeenCalled());
    return { made, saving };
  };

  it("control: with no change of person, the plan's tasks are reloaded and the counts come back", async () => {
    const { made, saving } = await start();
    made.resolve({ added: 1, removed: 2, kept: 3 });
    expect(await saving).toEqual({ added: 1, removed: 2, kept: 3 });
    expect(tasksApi.list).toHaveBeenCalled();
  });

  it("saved after u2 signed in: no result, nothing reloaded or shown as u2", async () => {
    const { made, saving } = await start();
    switchToU2();
    const tasks = useTaskStore.getState().tasks;
    made.resolve({ added: 1, removed: 0, kept: 0 });

    expect(await saving).toBeNull();
    expect(tasksApi.list).not.toHaveBeenCalled();
    expect(useTaskStore.getState().tasks).toBe(tasks);
    expect(titles()).toEqual([]);
  });

  it("failing after u2 signed in: no error shown to u2", async () => {
    const { made, saving } = await start();
    switchToU2();
    made.reject(new Error("offline"));

    expect(await saving).toBeNull();
    expect(titles()).toEqual([]);
  });

  it("u2 signing in while the tasks are reloaded: no result", async () => {
    useToastStore.setState({ toasts: [] });
    vi.spyOn(tasksApi, "createGenerated").mockResolvedValueOnce({ added: 1 } as never);
    const listing = deferred<never[]>();
    vi.spyOn(tasksApi, "list").mockReturnValueOnce(listing.promise as never);
    const saving = useTaskStore.getState().replaceGeneratedTasks("dmp-1", []);
    await vi.waitFor(() => expect(tasksApi.list).toHaveBeenCalled());
    switchToU2();
    listing.resolve([]);

    expect(await saving).toBeNull();
    expect(titles()).toEqual([]);
  });
});
