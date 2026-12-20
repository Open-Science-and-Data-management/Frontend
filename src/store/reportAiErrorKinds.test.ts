import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { AiError } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import { reportAiError } from "@/store/aiErrors";
import { AnalyzeProposalError, markRetryUnsafe } from "@/store/aiFailures";
import { useToastStore, type ToastInput } from "@/store/toastStore";

/**
 * Bug fix (analyzeProposal error propagation): a failure that isn't the AI
 * service's is reported as what it is, not as "Couldn't reach the AI
 * service". "Try again" is offered only when trying again can help and is
 * safe: an AI failure as before; a server or connection failure that a
 * second try can't repeat work for; never for the rest.
 */

const api = (status: number, code: string, message = `Refused: ${code}`) =>
  new ApiError({ status, code, message });
const ai = (
  code: ConstructorParameters<typeof AiError>[0]["code"],
  retryable: boolean,
) => new AiError({ code, retryable, userMessage: `AI said: ${code}` });

let spy: MockInstance<(toast: ToastInput) => string>;
const report = (err: unknown, ...rest: [(() => void)?]) => {
  const retry = rest.length ? rest[0] : () => {};
  reportAiError(err, { what: "redraft the plan", retry });
  expect(spy).toHaveBeenCalledOnce();
  return spy.mock.calls[0][0] as {
    title: unknown;
    description: unknown;
    variant?: string;
    action?: { label: unknown; onClick: () => void };
  };
};

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  spy = vi.spyOn(useToastStore.getState(), "toast");
});
afterEach(() => vi.restoreAllMocks());

describe("a server failure (ApiError)", () => {
  it("5xx: the server's own reason, and Try again that retries", () => {
    const retry = vi.fn();
    const toast = report(api(503, "unavailable", "The server is busy."), retry);
    expect(toast).toEqual({
      title: "Couldn't redraft the plan",
      description: "The server is busy.",
      variant: "destructive",
      action: { label: { key: "aiAction.tryAgain" }, onClick: retry },
    });
    expect(toast.description).not.toEqual({ key: "error.aiNetwork" });
  });

  it("500 counts as a server failure", () => {
    expect(report(api(500, "internal")).action).toBeDefined();
  });

  it("the connection failing: the app's message for that, and Try again", () => {
    const toast = report(api(0, "network", "dropped"));
    expect(toast.description).toEqual({ key: "error.network" });
    expect(toast.action).toBeDefined();
  });

  it.each([
    [400, "invalid_request"],
    [401, "not_signed_in"],
    [403, "not_plan_owner"],
    [404, "file_not_found"],
    [409, "plan_archived"],
    [422, "invalid_input"],
    [499, "client_closed"],
  ])(
    "%i %s: its reason, and no Try again (it would fail the same way)",
    (status, code) => {
      const toast = report(api(status, code, "Not allowed."));
      expect(toast.action).toBeUndefined();
      expect(toast.variant).toBe("destructive");
      expect(toast.description).toEqual(
        code === "not_signed_in"
          ? { key: "error.notSignedIn" }
          : "Not allowed.",
      );
    },
  );

  it("marked unsafe to retry: no Try again, whatever its status", () => {
    expect(
      report(markRetryUnsafe(api(503, "unavailable"))).action,
    ).toBeUndefined();
    spy.mockClear();
    expect(report(markRetryUnsafe(api(0, "network"))).action).toBeUndefined();
  });

  it('a server code that happens to be "aborted": a failure, not the stopped notice', () => {
    const toast = report(api(503, "aborted", "The server gave up."));
    expect(toast).toMatchObject({
      title: "Couldn't redraft the plan",
      description: "The server gave up.",
      variant: "destructive",
    });
  });

  it("no retry given: no Try again", () => {
    expect(report(api(503, "unavailable"), undefined).action).toBeUndefined();
  });
});

describe("analyzeProposal stopping before it had a plan", () => {
  it.each([
    ["not_saved", "Your changes weren't saved, so the plan wasn't redrafted."],
    ["closed", "The plan was closed, so it wasn't redrafted."],
    ["no_plan", "The analysis didn't produce a plan."],
  ] as const)("%s: says why, with no Try again", (code, message) => {
    const toast = report(new AnalyzeProposalError(code, message));
    expect(toast.description).toBe(message);
    expect(toast.action).toBeUndefined();
    expect(toast.variant).toBe("destructive");
  });
});

describe("any other failure", () => {
  it("an Error of no known kind: its own words, and Try again, as before", () => {
    const retry = vi.fn();
    const toast = report(new Error("Something specific broke."), retry);
    expect(toast.description).toBe("Something specific broke.");
    expect(toast.action).toEqual({
      label: { key: "aiAction.tryAgain" },
      onClick: retry,
    });
  });

  it("an Error of no known kind, marked unsafe to retry: no Try again", () => {
    expect(
      report(markRetryUnsafe(new Error("After the run."))).action,
    ).toBeUndefined();
  });

  it("an Error of no known kind, with no retry given: no Try again", () => {
    expect(report(new Error("x"), undefined).action).toBeUndefined();
  });

  it("an Error with no words: the general message", () => {
    expect(report(new Error("")).description).toEqual({ key: "error.unknown" });
  });

  it.each([
    ["a string", "boom"],
    ["a number", 42],
    ["null", null],
    ["undefined", undefined],
    ["an object that isn't an Error", { code: "x", message: "y" }],
  ])(
    "%s thrown: the general message, no Try again (nothing says it's safe)",
    (_name, thrown) => {
      const toast = report(thrown);
      expect(toast.description).toEqual({ key: "error.unknown" });
      expect(toast.action).toBeUndefined();
      expect(toast.title).toBe("Couldn't redraft the plan");
    },
  );

  it("never says the AI service is out of reach", () => {
    for (const thrown of [new Error("x"), api(500, "internal"), "boom"]) {
      spy.mockClear();
      reportAiError(thrown, { what: "x" });
      expect(spy.mock.calls[0][0].description).not.toEqual({
        key: "error.aiNetwork",
      });
    }
  });
});

describe("an AI failure (AiError): as before", () => {
  it("marked unsafe to retry: no Try again, even if retryable", () => {
    expect(
      report(markRetryUnsafe(ai("model_error", true))).action,
    ).toBeUndefined();
  });

  it.each([
    ["model_error", true, true],
    ["network", true, true],
    ["invalid_input", false, false],
    ["model_error", false, false],
  ] as const)("%s, retryable %s: Try again %s", (code, retryable, offered) => {
    const toast = report(ai(code, retryable));
    expect(toast.action !== undefined).toBe(offered);
  });

  it("stopped: the stopped notice, no button", () => {
    expect(report(ai("aborted", true))).toEqual({
      title: { key: "aiAction.stopped" },
      description: { key: "error.aiStopped" },
    });
  });

  it("hands back what it was given", () => {
    const err = ai("model_error", true);
    expect(reportAiError(err, { what: "x" })).toBe(err);
    const other = api(500, "internal");
    expect(reportAiError(other, { what: "x" })).toBe(other);
  });
});
