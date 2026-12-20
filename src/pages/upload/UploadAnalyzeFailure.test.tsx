import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import { Upload } from "@/pages/upload/Upload";
import * as aiErrors from "@/store/aiErrors";
import { AnalyzeProposalError } from "@/store/aiFailures";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Bug fix (analyzeProposal error propagation), the upload page: a failed
 * analysis says what failed. The page offers no Try again of its own, as
 * before, and a missing file is still left to the store (`file_*`).
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let analyzeProposal: ReturnType<typeof vi.fn>;
let uploadFile: ReturnType<typeof vi.fn>;

const render = async () => {
  await act(async () => {
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/upload?project=proj-1"]}>
          <Routes>
            <Route path="/upload" element={<Upload />} />
            <Route path="*" element={<p />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    );
  });
};

const button = (text: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text,
  );
const analyze = async () => {
  const input = container.querySelector<HTMLInputElement>("#proposal-upload")!;
  const file = new File(["x"], "proposal.docx");
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () =>
    input.dispatchEvent(new Event("change", { bubbles: true })),
  );
  await act(async () => button("Analyze & generate DMP")!.click());
  await act(async () => button("Analyze & generate")!.click());
};
const toasts = () => useToastStore.getState().toasts;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useToastStore.setState({ toasts: [] });
  analyzeProposal = vi.fn();
  uploadFile = vi.fn(async () => ({ file_id: "f1" }));
  useProjectStore.setState({
    projects: [{ project_id: "proj-1", project_name: "Project 1" }],
    files: [],
    uploadFile,
  } as never);
  useDmpStore.setState({ analyzeProposal } as never);
  useQuotaStore.setState({
    hasTokensFor: () => true,
    tokensLeft: () => 100000,
  } as never);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("analyzing a proposal, failing", () => {
  it("the server failing (5xx): its reason, not the AI being out of reach; no Try again here", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new ApiError({
        status: 503,
        code: "unavailable",
        message: "The server is busy.",
      }),
    );
    await render();
    await analyze();
    expect(analyzeProposal).toHaveBeenCalledOnce();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toMatchObject({
      title: "Couldn't analyze the proposal",
      description: "The server is busy.",
    });
    expect(toasts()[0].action).toBeUndefined();
  });

  it("no plan came of it: says so", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new AnalyzeProposalError(
        "no_plan",
        "The analysis didn't produce a plan.",
      ),
    );
    await render();
    await analyze();
    expect(toasts()[0]).toMatchObject({
      description: "The analysis didn't produce a plan.",
    });
    expect(toasts()[0].action).toBeUndefined();
  });

  it("the stored file gone (file_*): left to the store, as before", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new ApiError({ status: 404, code: "file_not_found", message: "Gone." }),
    );
    const report = vi.spyOn(aiErrors, "reportAiError");
    await render();
    await analyze();
    expect(report).not.toHaveBeenCalled();
  });

  it("the AI failing: its own words, no Try again here, as before", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new AiError({
        code: "model_error",
        retryable: true,
        userMessage: "Nothing came back.",
      }),
    );
    await render();
    await analyze();
    expect(toasts()[0]).toMatchObject({ description: "Nothing came back." });
    expect(toasts()[0].action).toBeUndefined();
  });
});
