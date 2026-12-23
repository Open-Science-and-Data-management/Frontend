import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dccApi } from "@/api/dccApi";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import * as aiStream from "@/api/aiStream";
import { setSessionUserId } from "@/config/current-user";
import { itemById } from "@/config/dcc";
import { dccLevelOf } from "@/config/dcc/levels";
import type { DccAnswer } from "@/config/dcc/types";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProposalAnalysisStore } from "@/store/proposalAnalysisStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { contractDone } from "@/test/analyzeDccContract";

type Stream = Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>;
type Draft = Record<string, unknown>;

const DRAFT: Draft = {
  title: "Rice genomes",
  ethical_issues_exist: false,
  dataset: [
    { dataset_id: "ds-1", type: "dataset", title: "Reads" },
    { dataset_id: "ds-2", type: "dataset", title: "Variants" },
  ],
};

const plan = (id: string, draft: Draft = DRAFT): ServerDmp =>
  ({
    object: "dmp",
    dmp_id: id,
    project_id: "p1",
    title: "Rice genomes",
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft,
    draft_revision: 3,
    versions: [],
  }) as ServerDmp;

const withQuotes = () => {
  const done = contractDone();
  Object.assign(done.provenance, {
    title: { source: "proposal", quote: "Rice genomes" },
    "dataset[0].title": { source: "proposal", quote: "Reads" },
    "dataset[0].type": { source: "proposal", quote: "sequencing reads" },
    "dataset[1].title": { source: "proposal", quote: "Variants" },
  });
  return done;
};

const ran = (done = withQuotes()): Stream => ({
  text: "",
  proposals: [],
  dmpId: "dmp-9",
  dcc: done.dcc,
  provenance: done.provenance,
  usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
});

const dmp = () => useDmpStore.getState();
const edited = () => useProposalAnalysisStore.getState().editedPaths("dmp-9");
const consent = () =>
  dccLevelOf(itemById("4.1")!, {
    answer: useDccStore.getState().answers["4.1"],
    analysis: useProposalAnalysisStore.getState().forPlan("dmp-9"),
    edited: edited(),
    draft: dmp().draft as Draft,
    proposalFileId: "file-30",
  });

const analyzeAndOpen = async (done = withQuotes()) => {
  vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValue(ran(done));
  await dmp().analyzeProposal({ projectId: "p1", fileId: "file-30" });
  await vi.waitFor(() => expect(dmp().opening).toBe(false));
  expect(dmp().openDmpId).toBe("dmp-9");
};

beforeEach(() => {
  localStorage.clear();
  setSessionUserId("u1");
  useToastStore.setState({ toasts: [] });
  useProposalAnalysisStore.setState({ byPlan: {}, edited: {} });
  useDccStore.setState({
    dmpId: null,
    answers: {},
    suggestions: {},
    mode: null,
  });
  vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id: string) => plan(id));
  vi.spyOn(dmpsApi, "saveDraft").mockResolvedValue({
    draft_revision: 4,
    draft: {},
  } as never);
});

afterEach(() => {
  dmp().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null, draft: {} });
  setSessionUserId(null);
  vi.restoreAllMocks();
});

describe("loading the plan the run wrote is not an edit", () => {
  it("nothing is edited after Analyze opens the plan, and 4.1 is level 1", async () => {
    await analyzeAndOpen();
    expect(edited()).toEqual([]);
    expect(consent().kind).toBe("in-draft");
  });

  it("reloading the plan from the server is not an edit", async () => {
    await analyzeAndOpen();
    await dmp().refreshDmp("dmp-9");
    expect(edited()).toEqual([]);
  });
});

describe("the researcher editing a field retires that field only", () => {
  it("setting the same value again", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "ethical_issues_exist" as never, false as never);
    expect(edited()).toEqual(["ethical_issues_exist"]);
    expect(consent().kind).toBe("edited");
  });

  it("changing it and back", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "ethical_issues_exist" as never, true as never);
    expect(consent().kind).toBe("draft-differs");
    dmp().setField("dmp-9", "ethical_issues_exist" as never, false as never);
    expect(consent().kind).toBe("edited");
  });

  it("editing another field leaves the others", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "title" as never, "Rice" as never);
    expect(edited()).toEqual(["title"]);
    expect(consent().kind).toBe("in-draft");
  });

  it("editing one output's field retires that output's field only", async () => {
    await analyzeAndOpen();
    dmp().updateDataset("dmp-9", "ds-2", { title: "Variants" } as never);
    expect(edited()).toEqual(["dataset[1].title"]);
  });

  it("an action that changes a quoted value retires it", async () => {
    await analyzeAndOpen();
    dmp().changeDatasetType("dmp-9", "ds-1", "software" as never);
    expect(edited()).toContain("dataset[0].type");
    expect(edited()).not.toContain("dataset[1].title");
    expect(edited()).not.toContain("title");
    expect(edited()).not.toContain("ethical_issues_exist");
  });

  it("removing an output retires every output path, as the indexes move", async () => {
    await analyzeAndOpen();
    dmp().removeDataset("dmp-9", "ds-1");
    expect(edited().sort()).toEqual([
      "dataset[0].title",
      "dataset[0].type",
      "dataset[1].title",
    ]);
    expect(edited()).not.toContain("title");
  });

  it("adding an output keeps the others' fields", async () => {
    await analyzeAndOpen();
    dmp().addDataset("dmp-9", "dataset" as never);
    expect(edited()).toEqual([]);
  });

  it("an edit to a plan that isn't open retires nothing", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-8", "ethical_issues_exist" as never, true as never);
    expect(edited()).toEqual([]);
  });

  it("a new Analyze run of the plan starts with nothing edited", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "ethical_issues_exist" as never, false as never);
    await analyzeAndOpen();
    expect(edited()).toEqual([]);
    expect(consent().kind).toBe("in-draft");
  });

  it("a path with no quote is not tracked", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "description" as never, "x" as never);
    expect(edited()).toEqual([]);
  });

  it("signing out forgets what was edited", async () => {
    await analyzeAndOpen();
    dmp().setField("dmp-9", "title" as never, "Rice" as never);
    setSessionUserId(null);
    expect(useProposalAnalysisStore.getState().edited).toEqual({});
  });
});

describe("retiring a field leaves the DCC answers alone", () => {
  const saved: DccAnswer = {
    item_id: "4.1",
    status: "answered",
    option_ids: ["d"],
    answered_by: "u1",
    answered_at: "2026-12-23T09:00:00Z",
  };

  it("an answer saved before the edit stays, and comes first", async () => {
    await analyzeAndOpen();
    const save = vi.spyOn(dccApi, "save");
    const clear = vi.spyOn(dccApi, "clear");
    useDccStore.setState({ dmpId: "dmp-9", answers: { "4.1": saved } });
    dmp().setField("dmp-9", "ethical_issues_exist" as never, true as never);
    expect(useDccStore.getState().answers).toEqual({ "4.1": saved });
    expect(save).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(consent()).toEqual({ kind: "answered" });
  });

  const chooseConsent = async (optionId: string) => {
    vi.spyOn(dccApi, "currentMode").mockReturnValue("local");
    vi.spyOn(dccApi, "save").mockImplementation(async (_id, answer) => answer);
    useDccStore.setState({
      dmpId: "dmp-9",
      mode: "local",
      answers: {},
      status: "ready",
    });
    useDmpStore.setState({ status: "draft" });
    return useDccStore
      .getState()
      .choose("4.1", [optionId], { confirm: async () => true });
  };

  it("choosing a DCC option that changes the field retires it and saves the answer as asked", async () => {
    await analyzeAndOpen();
    expect(await chooseConsent("a")).toBe("saved");
    expect(dmp().draft.ethical_issues_exist).toBe(true);
    expect(useDccStore.getState().answers["4.1"]?.option_ids).toEqual(["a"]);
    expect(edited()).toEqual(["ethical_issues_exist"]);
    expect(consent()).toEqual({ kind: "answered" });
  });

  it("choosing the option the draft already holds writes nothing, retires nothing, and saves the answer", async () => {
    await analyzeAndOpen();
    expect(await chooseConsent("d")).toBe("saved");
    expect(useDccStore.getState().answers["4.1"]?.option_ids).toEqual(["d"]);
    expect(edited()).toEqual([]);
    expect(consent()).toEqual({ kind: "answered" });
  });
});
