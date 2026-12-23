import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dccApi } from "@/api/dccApi";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import * as aiStream from "@/api/aiStream";
import { readProposalAnalysis } from "@/api/proposalAnalysis";
import { setSessionUserId } from "@/config/current-user";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProposalAnalysisStore } from "@/store/proposalAnalysisStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { contractDone } from "@/test/analyzeDccContract";

type Stream = Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>;

const deferred = <T>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
};

const plan = (id: string): ServerDmp =>
  ({
    object: "dmp",
    dmp_id: id,
    project_id: "p1",
    title: `Plan ${id}`,
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title: `Plan ${id}` },
    draft_revision: 3,
    versions: [],
  }) as ServerDmp;

const ran = (dmpId: string, extra: Partial<Stream> = {}): Stream => ({
  text: "",
  proposals: [],
  dmpId,
  usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
  ...extra,
});

const analyze = () =>
  useDmpStore
    .getState()
    .analyzeProposal({ projectId: "p1", fileId: "file-30" });
const kept = (id: string) => useProposalAnalysisStore.getState().forPlan(id);

beforeEach(() => {
  localStorage.clear();
  setSessionUserId("u1");
  useToastStore.setState({ toasts: [] });
  useProposalAnalysisStore.setState({ byPlan: {} });
  useDccStore.setState({
    dmpId: null,
    answers: {},
    suggestions: {},
    mode: null,
  });
  vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id: string) => plan(id));
});

afterEach(() => {
  useDmpStore.getState().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null, draft: {} });
  setSessionUserId(null);
  vi.restoreAllMocks();
});

describe("Analyze a proposal keeps what the run found for its plan", () => {
  it("keeps the dcc and provenance of the run, read by the contract's rules", async () => {
    const done = contractDone();
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue(
      ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }),
    );
    await analyze();
    expect(kept("dmp-9")).toEqual(readProposalAnalysis(done));
  });

  it("a run whose done has no dcc keeps its provenance and no analysis", async () => {
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue(
      ran("dmp-9", { provenance: contractDone().provenance }),
    );
    await analyze();
    expect(kept("dmp-9")?.dcc).toBeNull();
    expect(Object.keys(kept("dmp-9")!.provenance)).toEqual([
      "ethical_issues_exist",
      "title",
    ]);
  });

  it("a later run of the same plan replaces the earlier one", async () => {
    const done = contractDone();
    const stream = vi.spyOn(aiStream, "analyzeProposalStream");
    stream.mockResolvedValueOnce(
      ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }),
    );
    await analyze();
    stream.mockResolvedValueOnce(ran("dmp-9"));
    await analyze();
    expect(kept("dmp-9")).toEqual({ provenance: {}, dcc: null });
  });

  it("each plan keeps its own", async () => {
    const done = contractDone();
    const stream = vi.spyOn(aiStream, "analyzeProposalStream");
    stream.mockResolvedValueOnce(
      ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }),
    );
    await analyze();
    stream.mockResolvedValueOnce(ran("dmp-8"));
    await analyze();
    expect(kept("dmp-9")?.dcc).not.toBeNull();
    expect(kept("dmp-8")?.dcc).toBeNull();
  });

  it("saves no answer and puts none on the checklist", async () => {
    const save = vi.spyOn(dccApi, "save");
    const done = contractDone();
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue(
      ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }),
    );
    await analyze();
    expect(save).not.toHaveBeenCalled();
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("keeps nothing for a run that made no plan", async () => {
    const done = contractDone();
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue({
      ...ran("x", { dcc: done.dcc, provenance: done.provenance }),
      dmpId: undefined,
    });
    await analyze().catch(() => undefined);
    expect(useProposalAnalysisStore.getState().byPlan).toEqual({});
  });
});

describe("what a run found belongs to the person who ran it", () => {
  it("a run that ends after they signed out keeps nothing", async () => {
    const run = deferred<Stream>();
    vi.spyOn(aiStream, "analyzeProposalStream").mockReturnValue(run.promise);
    const done = contractDone();
    const going = analyze();
    setSessionUserId("u2");
    run.resolve(ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }));
    await going.catch(() => undefined);
    expect(kept("dmp-9")).toBeUndefined();
  });

  it("signing out forgets what was kept", async () => {
    const done = contractDone();
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue(
      ran("dmp-9", { dcc: done.dcc, provenance: done.provenance }),
    );
    await analyze();
    expect(kept("dmp-9")).toBeDefined();
    setSessionUserId(null);
    expect(useProposalAnalysisStore.getState().byPlan).toEqual({});
  });
});
