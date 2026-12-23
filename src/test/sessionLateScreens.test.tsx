import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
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

import * as aiStream from "@/api/aiStream";
import { dccApi } from "@/api/dccApi";
import { dmpsApi } from "@/api/dmpsApi";
import { fileApi } from "@/api/fileApi";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { DCC_CHECKLIST } from "@/config/dcc";
import { CreateDmp } from "@/pages/createDMP/CreateDmp";
import { DccChecklist } from "@/pages/dcc/DccChecklist";
import { MyDmps } from "@/pages/dmps/MyDmps";
import { ReviewDetail } from "@/pages/review/ReviewDetail";
import { Upload } from "@/pages/upload/Upload";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";

/**
 * A screen's next step after u1's request succeeds, u1 having signed out and
 * u2 in: u2 isn't moved, shown or told anything, nothing of u2's changes,
 * and nothing more is asked for. The screen stays up through the change, as
 * it does when a refreshed session turns out to be someone else's; signing
 * out by hand also takes the screen down, which is easier.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const deferred = () => {
  let resolve!: (v: unknown) => void;
  const promise = new Promise<never>((res) => (resolve = res as never));
  return { promise, resolve };
};
let host: HTMLDivElement;
let root: Root;
let pathname = "";
let answer: ReturnType<typeof deferred>;

const Where = () => {
  pathname = useLocation().pathname;
  return null;
};
const signIn = (userId: string | null, role = "researcher") =>
  useAuthStore.setState({
    userId,
    user: userId && {
      user_id: userId,
      role,
      name: userId,
      surname: "",
      email: `${userId}@example.org`,
    },
  } as never);
const render = (ui: React.ReactElement, path: string, at: string) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[at]}>
            <Where />
            <Routes>
              <Route path={path} element={ui} />
              <Route path="*" element={<p />} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const click = (name: string) =>
  act(async () => {
    const found = [...document.body.querySelectorAll("button")]
      .filter((b) => b.textContent?.trim() === name)
      .at(-1);
    if (!found) throw new Error(`no button "${name}"`);
    found.click();
  });
/** u1 out, u2 in, holding the same plan by id. */
const takeOver = () =>
  act(async () => {
    signIn(null);
    signIn("u2");
    useDmpStore.setState({ dmps: [record()], openDmpId: "dmp-1" } as never);
    useProjectStore.setState({
      projects: [{ project_id: "p1", project_name: "Reef", status: "draft" }],
    } as never);
    useDccStore.setState({ dmpId: "dmp-1", mode: "server", status: "ready" });
  });
const finish = (value: unknown) =>
  act(async () => {
    answer.resolve(value);
    for (let i = 0; i < 5; i++) await new Promise<void>((r) => setTimeout(r));
  });
const nothingTold = () => expect(useToastStore.getState().toasts).toEqual([]);

const waiting = {
  number: 2,
  status: "pending",
  edit_type: "major",
  changes: [],
  snapshot: { title: "Plan" },
  created_at: new Date("2026-01-01"),
  minor_edits: [],
};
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
const serverPlan = (over: object = {}) => ({
  ...record(),
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
  active_version: null,
  archived_at: null,
  draft_revision: 3,
  ...over,
});

const stores = [useDmpStore, useDccStore, useProjectStore, useQuotaStore];
const asWere = stores.map((s) => ({ ...s.getState() }));

beforeEach(() => {
  localStorage.clear();
  answer = deferred();
  signIn("u1");
  useToastStore.setState({ toasts: [] });
  useProjectStore.setState({
    projects: [
      { project_id: "p1", project_name: "Reef", proposal_file_id: "f1" },
    ],
    files: [],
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
  stores.forEach((s, i) => s.setState(asWere[i] as never, true));
  vi.restoreAllMocks();
});

describe("the checklist page", () => {
  const open = async () => {
    const item = DCC_CHECKLIST[0];
    useDmpStore.setState({ status: "draft", coverage: "low" });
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
  const found = [{ item_id: DCC_CHECKLIST[0].id, option_ids: ["u1's"] }];
  const ask = async () => {
    vi.spyOn(dccApi, "suggest").mockReturnValueOnce(answer.promise);
    await open();
    await click("Get options from AI");
  };
  it("options asked for: control, put on u1's checklist", async () => {
    await ask();
    await finish(found);
    expect(Object.keys(useDccStore.getState().suggestions)).toHaveLength(1);
  });
  it("options asked for: not put on u2's checklist of the same plan", async () => {
    await ask();
    await takeOver();
    await finish(found);
    expect(useDccStore.getState().suggestions).toEqual({});
    nothingTold();
  });
  const note = () => host.querySelector('p[role="status"]')?.textContent;
  it("no options came back: control, u1 is told on the page", async () => {
    await ask();
    await finish([]);
    expect(note()).toContain("AI has no suggested options");
  });
  it("no options came back: u2 isn't told", async () => {
    await ask();
    await takeOver();
    await finish([]);
    expect(note()).toBeUndefined();
  });

  const redraft = async (reapplyAll: () => Promise<boolean>) => {
    await open();
    useDccStore.setState({ reapplyAll });
    useDmpStore.setState({ analyzeProposal: () => answer.promise });
    await click("Have AI redraft the whole plan with these answers");
  };
  const redrafted = { opened: true, dmpId: "dmp-1", coverage: "ok" };
  it("redrafted: control, u1's answers go on the new draft", async () => {
    const reapply = vi.fn(async () => true);
    await redraft(reapply);
    await finish(redrafted);
    expect(reapply).toHaveBeenCalledOnce();
  });
  it("redrafted: nothing is written to u2's draft", async () => {
    const reapply = vi.fn(async () => true);
    await redraft(reapply);
    await takeOver();
    await finish(redrafted);
    expect(reapply).not.toHaveBeenCalled();
    nothingTold();
  });
  const reapplying = async () => {
    const applied = deferred();
    await redraft(() => applied.promise);
    await finish(redrafted);
    answer = applied;
  };
  it("answers not put back: control, u1 is told on the page", async () => {
    await reapplying();
    await finish(false);
    expect(note()).toContain("Some answers weren't written");
  });
  it("answers not put back: u2 isn't told", async () => {
    await reapplying();
    await takeOver();
    await finish(false);
    expect(note()).toBeUndefined();
  });
});

describe("the upload page", () => {
  const analyze = async () => {
    await render(<Upload />, "/upload", "/upload?project=p1");
    const input = document.querySelector("#proposal-upload")!;
    await act(async () => {
      Object.defineProperty(input, "files", {
        value: [new File(["x"], "proposal.docx")],
        configurable: true,
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click("Analyze & generate DMP");
    await click("Analyze & generate");
  };
  const stored = { file_id: "f1", project_id: "p1", filename: "proposal.docx" };
  const run = vi.fn();
  beforeEach(() => {
    run.mockReset();
    useDmpStore.setState({ analyzeProposal: run });
  });
  const analyzed = { opened: true, dmpId: "dmp-1", coverage: "ok" };
  const status = () => useProjectStore.getState().projects[0].status;

  it("control: uploaded, analyzed, and on to the checklist", async () => {
    vi.spyOn(fileApi, "upload").mockResolvedValue(stored as never);
    run.mockReturnValueOnce(answer.promise);
    await analyze();
    await finish(analyzed);
    expect(run).toHaveBeenCalledOnce();
    expect(status()).toBe("active");
    expect(pathname).toBe("/dmp/dmp-1/dcc");
  });
  it("uploaded once u2 is in: not analyzed in u2's name, nor on u2's budget", async () => {
    vi.spyOn(fileApi, "upload").mockReturnValueOnce(answer.promise);
    await analyze();
    await takeOver();
    await finish(stored);
    expect(run).not.toHaveBeenCalled();
    expect(pathname).toBe("/upload");
    // u2 isn't left watching u1's progress.
    expect(document.body.textContent).toContain("Analyze & generate DMP");
    nothingTold();
  });
  it("analyzed once u2 is in: u2 isn't moved, and u2's project and checklist stay as they were", async () => {
    vi.spyOn(fileApi, "upload").mockResolvedValue(stored as never);
    run.mockReturnValueOnce(answer.promise);
    await analyze();
    await takeOver();
    await finish(analyzed);
    expect(status()).toBe("draft");
    expect(useDccStore.getState().freshFromAnalysis).toBe(false);
    expect(pathname).toBe("/upload");
    expect(document.body.textContent).toContain("Analyze & generate DMP");
    nothingTold();
  });
  it("with the store's own analysis: u2 isn't moved either", async () => {
    useDmpStore.setState({
      analyzeProposal: asWere[0]["analyzeProposal" as never],
    });
    vi.spyOn(fileApi, "upload").mockResolvedValue(stored as never);
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValueOnce(
      answer.promise,
    );
    const get = vi.spyOn(dmpsApi, "get");
    await analyze();
    await takeOver();
    await finish({ dmpId: "dmp-1", proposals: [], text: "", usage: {} });
    expect(get).not.toHaveBeenCalled();
    expect(status()).toBe("draft");
    expect(pathname).toBe("/upload");
  });
});

describe("moving on after the store is done", () => {
  const cases: Record<
    string,
    { start: () => Promise<unknown>; stays: string; goes: string }
  > = {
    "a version approved": {
      start: async () => {
        signIn("u1", "committee");
        const pending = { versions: [waiting] };
        useDmpStore.setState({ dmps: [record(pending)] } as never);
        vi.spyOn(dmpsApi, "get").mockResolvedValue(
          serverPlan(pending) as never,
        );
        vi.spyOn(dmpsApi, "approve").mockReturnValueOnce(answer.promise);
        await render(<ReviewDetail />, "/review/:dmpId", "/review/dmp-1");
        await click("Approve version 2");
        await click("Approve");
      },
      stays: "/review/dmp-1",
      goes: "/review",
    },
    "a draft archived": {
      start: async () => {
        useDmpStore.setState({
          openDmpId: "dmp-1",
          draft: { title: "Plan" },
          status: "draft",
          saveState: "saved",
        });
        vi.spyOn(dmpsApi, "archive").mockReturnValueOnce(answer.promise);
        await render(<CreateDmp />, "/dmp/:dmpId/edit", "/dmp/dmp-1/edit");
        await click("Cancel");
        await click("Archive draft");
      },
      stays: "/dmp/dmp-1/edit",
      goes: "/",
    },
  };
  for (const [name, c] of Object.entries(cases)) {
    it(`${name}: control, u1 moves on`, async () => {
      await c.start();
      await finish(serverPlan());
      expect(pathname).toBe(c.goes);
    });
    it(`${name}: u2 isn't moved`, async () => {
      await c.start();
      await takeOver();
      await finish(serverPlan());
      expect(pathname).toBe(c.stays);
      expect(useDmpStore.getState().openDmpId).toBe("dmp-1");
      nothingTold();
    });
  }

  const unarchive = async () => {
    vi.spyOn(dmpsApi, "unarchive").mockResolvedValue(serverPlan() as never);
    const get = vi
      .spyOn(dmpsApi, "get")
      .mockResolvedValue(serverPlan() as never);
    useDmpStore.setState({
      openDmpId: "dmp-1",
      libraryStatus: "ready",
      dmps: [record({ archived_at: new Date("2026-01-03") })],
    } as never);
    await render(<MyDmps />, "/dmps", "/dmps");
    const filter = [...document.querySelectorAll("select")].find((s) =>
      s.querySelector('option[value="archived"]'),
    )!;
    await act(async () => {
      filter.value = "archived";
      filter.dispatchEvent(new Event("change", { bubbles: true }));
    });
    get.mockReturnValueOnce(answer.promise);
    const row = [...document.querySelectorAll("button, [role=button], a")].find(
      (b) => b.textContent?.includes("Plan"),
    ) as HTMLElement;
    await act(async () => row.click());
    await click("Unarchive");
  };
  it("a plan restored: control, u1 goes to it", async () => {
    await unarchive();
    await finish(serverPlan());
    expect(pathname).not.toBe("/dmps");
  });
  it("a plan restored: u2 isn't taken to it", async () => {
    await unarchive();
    await takeOver();
    await finish(serverPlan());
    expect(pathname).toBe("/dmps");
  });
});
