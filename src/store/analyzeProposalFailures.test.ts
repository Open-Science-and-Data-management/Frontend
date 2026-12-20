import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import * as aiStream from "@/api/aiStream";
import { AiError } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import { setSessionUserId } from "@/config/current-user";
import { AnalyzeProposalError, isRetryUnsafe } from "@/store/aiFailures";
import { useDmpStore } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Bug fix (analyzeProposal error propagation): the store says why a run
 * stopped with a typed error (same words as before), hands on the error it
 * got unchanged, and marks a failure after the AI already ran as unsafe to
 * retry. What it saves, keeps and opens is as before.
 */

type Stream = Awaited<ReturnType<typeof aiStream.analyzeProposalStream>>;
const deferred = <T>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>(
    (res, rej) => ((resolve = res), (reject = rej)),
  );
  return { promise, resolve, reject };
};

const plan = (
  id: string,
  draft: Record<string, unknown> = { title: `Plan ${id}` },
): ServerDmp =>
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
    draft,
    draft_revision: 3,
    versions: [],
  }) as ServerDmp;

const ran = (dmpId?: string): Stream => ({
  text: "",
  proposals: [],
  dmpId,
  usage: { input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 },
});

const store = () => useDmpStore.getState();
const open = async (id: string) => {
  store().openDmp(id);
  await vi.waitFor(() => expect(store().opening).toBe(false));
};
const rejection = async (run: Promise<unknown>) => {
  try {
    await run;
  } catch (err) {
    return err;
  }
  throw new Error("expected the run to fail");
};

beforeEach(() => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
  vi.spyOn(dmpsApi, "get").mockImplementation(async (id: string) => plan(id));
});
afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null, draft: {} });
  setSessionUserId(null);
  vi.restoreAllMocks();
});

describe("the save before a redraft failing (not_saved)", () => {
  it("stops with not_saved, the same words, after the save's own notice only", async () => {
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed before");
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(
      new ApiError({ status: 500, code: "internal", message: "Server error" }),
    );
    const stream = vi.spyOn(aiStream, "analyzeProposalStream");

    const err = await rejection(
      store().analyzeProposal({
        projectId: "p1",
        fileId: "f1",
        replace: "dmp-1",
      }),
    );

    expect(err).toBeInstanceOf(AnalyzeProposalError);
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      code: "not_saved",
      message: "Your changes weren't saved, so the plan wasn't redrafted.",
    });
    expect(stream).not.toHaveBeenCalled();
    // The save said so itself, once.
    expect(useToastStore.getState().toasts.map((t) => t.title)).toEqual([
      "Your changes weren't saved",
    ]);
  });

  it("keeps the edits, and the next save sends them", async () => {
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed before");
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockRejectedValueOnce(
        new ApiError({
          status: 500,
          code: "internal",
          message: "Server error",
        }),
      )
      .mockResolvedValueOnce({ draft_revision: 4, draft: {} });
    await rejection(
      store().analyzeProposal({
        projectId: "p1",
        fileId: "f1",
        replace: "dmp-1",
      }),
    );

    expect(store().draft.description).toBe("Typed before");
    expect(store().saveState).toBe("error");
    await store().flushDraft("dmp-1");
    expect(save).toHaveBeenLastCalledWith(
      "dmp-1",
      expect.objectContaining({ description: "Typed before" }),
      3,
    );
    expect(store().saveState).toBe("saved");
  });
});

describe("the plan closed during the save before a redraft (closed)", () => {
  it("stops with closed and the same words; the AI isn't asked", async () => {
    setSessionUserId("u1");
    await open("dmp-1");
    store().setField("dmp-1", "description", "Typed in A");
    const saved = deferred<{
      draft_revision: number;
      draft: Record<string, unknown>;
    }>();
    const save = vi
      .spyOn(dmpsApi, "saveDraft")
      .mockReturnValueOnce(saved.promise);
    const stream = vi.spyOn(aiStream, "analyzeProposalStream");
    const run = store().analyzeProposal({
      projectId: "p1",
      fileId: "f1",
      replace: "dmp-1",
    });
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    await open("dmp-2");
    setSessionUserId(null);
    saved.resolve({ draft_revision: 4, draft: {} });

    const err = await rejection(run);
    expect(err).toBeInstanceOf(AnalyzeProposalError);
    expect(err).toMatchObject({
      code: "closed",
      message: "The plan was closed, so it wasn't redrafted.",
    });
    expect(stream).not.toHaveBeenCalled();
  });
});

describe("the analysis producing no plan (no_plan)", () => {
  it("stops with no_plan and the same words", async () => {
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValueOnce(
      ran(undefined),
    );
    const err = await rejection(
      store().analyzeProposal({ projectId: "p1", fileId: "f1" }),
    );
    expect(err).toBeInstanceOf(AnalyzeProposalError);
    expect(err).toMatchObject({
      code: "no_plan",
      message: "The analysis didn't produce a plan.",
    });
  });
});

describe("the error it got, handed on as it was", () => {
  it("the server refusing before the run (5xx): the same ApiError, safe to retry", async () => {
    const refused = new ApiError({
      status: 503,
      code: "unavailable",
      message: "Busy.",
    });
    vi.spyOn(aiStream, "analyzeProposalStream").mockRejectedValueOnce(refused);
    const err = await rejection(
      store().analyzeProposal({ projectId: "p1", fileId: "f1" }),
    );
    expect(err).toBe(refused);
    expect(isRetryUnsafe(err)).toBe(false);
  });

  it("the AI failing: the same AiError, its retry left to it", async () => {
    const failed = new AiError({
      code: "model_error",
      retryable: true,
      userMessage: "Nothing.",
    });
    vi.spyOn(aiStream, "analyzeProposalStream").mockRejectedValueOnce(failed);
    const err = await rejection(
      store().analyzeProposal({ projectId: "p1", fileId: "f1" }),
    );
    expect(err).toBe(failed);
    expect(isRetryUnsafe(err)).toBe(false);
  });

  it.each([
    [
      "5xx",
      new ApiError({ status: 503, code: "unavailable", message: "Busy." }),
    ],
    [
      "a dropped connection",
      new ApiError({ status: 0, code: "network", message: "dropped" }),
    ],
  ])(
    "fetching the plan after the AI ran failing (%s): the same error, marked unsafe to retry",
    async (_n, failure) => {
      await open("dmp-1");
      vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValueOnce(
        ran("dmp-1"),
      );
      vi.mocked(dmpsApi.get).mockRejectedValueOnce(failure);
      const err = await rejection(
        store().analyzeProposal({
          projectId: "p1",
          fileId: "f1",
          replace: "dmp-1",
        }),
      );
      expect(err).toBe(failure);
      expect(isRetryUnsafe(err)).toBe(true);
    },
  );

  it("a run that succeeds marks nothing, and opens the plan as before", async () => {
    vi.spyOn(aiStream, "analyzeProposalStream").mockResolvedValueOnce(
      ran("dmp-3"),
    );
    const result = await store().analyzeProposal({
      projectId: "p1",
      fileId: "f1",
    });
    expect(result).toMatchObject({ dmpId: "dmp-3", opened: true });
  });
});
