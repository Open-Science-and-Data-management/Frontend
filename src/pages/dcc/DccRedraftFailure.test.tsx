import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { DCC_CHECKLIST } from "@/config/dcc";
import { translate } from "@/i18n";
import { DccChecklist } from "@/pages/dcc/DccChecklist";
import * as aiErrors from "@/store/aiErrors";
import {
  AnalyzeProposalError,
  isRetryUnsafe,
  markRetryUnsafe,
} from "@/store/aiFailures";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Bug fix (analyzeProposal error propagation), the DCC page's redraft: a
 * failure says what it is; Try again is there only when redrafting again
 * is safe and could help; a save failure the store already told the person
 * about isn't told twice.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let analyzeProposal: ReturnType<typeof vi.fn>;
let reapplyAll: ReturnType<typeof vi.fn>;

const render = async () => {
  await act(async () => {
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={["/dmp/dmp-1/dcc"]}>
            <Routes>
              <Route path="/dmp/:dmpId/dcc" element={<DccChecklist />} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    );
  });
};

const redraftButton = () =>
  [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(translate("dcc.ai.redraft")),
  );
const redraft = async () => {
  const button = redraftButton();
  expect(button).toBeDefined();
  expect(button!.disabled).toBe(false);
  await act(async () => button!.click());
};
const toasts = () => useToastStore.getState().toasts;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useToastStore.setState({ toasts: [] });
  analyzeProposal = vi.fn();
  reapplyAll = vi.fn(async () => true);
  const item = DCC_CHECKLIST[0];
  useDmpStore.setState({
    status: "draft",
    coverage: "low",
    dmps: [{ dmp_id: "dmp-1", project_id: "p1" }],
    analyzeProposal,
  } as never);
  useProjectStore.setState({
    projects: [{ project_id: "p1", proposal_file_id: "f1" }],
  } as never);
  useDccStore.setState({
    load: vi.fn(async () => undefined),
    status: "ready",
    mode: "local",
    suggestions: {},
    freshFromAnalysis: true,
    reapplyAll,
    answers: {
      [item.id]: {
        item_id: item.id,
        status: "answered",
        option_ids: [],
        other_text: "Shared openly",
        answered_by: "u1",
        answered_at: "2025-01-01T00:00:00.000Z",
      },
    },
  } as never);
  useQuotaStore.setState({ hasTokensFor: () => true } as never);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("redrafting from the DCC page, failing", () => {
  it("the server refusing before the run (5xx): its reason, and Try again that redrafts again", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new ApiError({
        status: 503,
        code: "unavailable",
        message: "The server is busy.",
      }),
    );
    await render();
    await redraft();

    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toMatchObject({
      title: "Couldn't redraft the plan",
      description: "The server is busy.",
    });
    expect(toasts()[0].action).toBeDefined();
    analyzeProposal.mockResolvedValueOnce({
      opened: false,
      dmpId: "dmp-1",
      coverage: "ok",
    });
    await act(async () => toasts()[0].action!.onClick());
    expect(analyzeProposal).toHaveBeenCalledTimes(2);
  });

  it("4xx: its reason, no Try again", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "not_plan_owner",
        message: "Only the owner can redraft.",
      }),
    );
    await render();
    await redraft();
    expect(toasts()[0]).toMatchObject({
      description: "Only the owner can redraft.",
    });
    expect(toasts()[0].action).toBeUndefined();
  });

  it("fetching the plan after the AI ran failing (marked by the store): no Try again", async () => {
    analyzeProposal.mockRejectedValueOnce(
      markRetryUnsafe(
        new ApiError({ status: 503, code: "unavailable", message: "Busy." }),
      ),
    );
    await render();
    await redraft();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0].action).toBeUndefined();
  });

  it.each([
    [
      "5xx",
      () =>
        new ApiError({ status: 503, code: "unavailable", message: "Busy." }),
    ],
    [
      "a dropped connection",
      () => new ApiError({ status: 0, code: "network", message: "dropped" }),
    ],
  ])(
    "re-applying the answers after the redraft failing (%s): the same error, marked, no Try again",
    async (_n, make) => {
      const failure = make();
      analyzeProposal.mockResolvedValueOnce({
        opened: true,
        dmpId: "dmp-1",
        coverage: "ok",
      });
      reapplyAll.mockRejectedValueOnce(failure);
      const report = vi.spyOn(aiErrors, "reportAiError");
      await render();
      await redraft();

      expect(report).toHaveBeenCalledOnce();
      expect(report.mock.calls[0][0]).toBe(failure);
      expect(isRetryUnsafe(failure)).toBe(true);
      expect(toasts()).toHaveLength(1);
      expect(toasts()[0].action).toBeUndefined();
      expect(analyzeProposal).toHaveBeenCalledOnce();
    },
  );

  it("the save before it failing (not_saved): no second notice from the page", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new AnalyzeProposalError(
        "not_saved",
        "Your changes weren't saved, so the plan wasn't redrafted.",
      ),
    );
    const report = vi.spyOn(aiErrors, "reportAiError");
    await render();
    await redraft();
    expect(report).not.toHaveBeenCalled();
    expect(toasts()).toEqual([]);
    // Ready to try again by hand.
    expect(redraftButton()!.disabled).toBe(false);
  });

  it.each([
    ["closed", "The plan was closed, so it wasn't redrafted."],
    ["no_plan", "The analysis didn't produce a plan."],
  ] as const)("%s: says why, no Try again", async (code, message) => {
    analyzeProposal.mockRejectedValueOnce(
      new AnalyzeProposalError(code, message),
    );
    await render();
    await redraft();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toMatchObject({
      title: "Couldn't redraft the plan",
      description: message,
    });
    expect(toasts()[0].action).toBeUndefined();
  });

  it("an Error of no known kind: its own words, and Try again, as before", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new Error("Something specific broke."),
    );
    await render();
    await redraft();
    expect(toasts()[0]).toMatchObject({
      description: "Something specific broke.",
    });
    expect(toasts()[0].action).toBeDefined();
  });

  it("a value that isn't an Error thrown: the general message, no Try again", async () => {
    analyzeProposal.mockRejectedValueOnce("boom");
    await render();
    await redraft();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0].action).toBeUndefined();
  });

  it("the AI failing: Try again as before", async () => {
    analyzeProposal.mockRejectedValueOnce(
      new AiError({
        code: "model_error",
        retryable: true,
        userMessage: "Nothing came back.",
      }),
    );
    await render();
    await redraft();
    expect(toasts()[0]).toMatchObject({ description: "Nothing came back." });
    expect(toasts()[0].action).toBeDefined();
  });
});
