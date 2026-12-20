import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/api/aiContract";
import { reportAiError } from "@/store/aiErrors";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11 phase 3: an AI call's failure toast. Its button ("Try again"), the
 * "Stopped" notice and the app's own reasons are messages in the chosen
 * language; a caller can name what failed as a message too (`title`), or in
 * words as before (`what`). Whether there's a button, and what it does, are
 * as before.
 */

const toast = () => vi.spyOn(useToastStore.getState(), "toast");
const ai = (
  code: ConstructorParameters<typeof AiError>[0]["code"],
  userMessage: string,
  retryable = true,
  resets_at: Date | null = null,
) => new AiError({ code, retryable, userMessage, resets_at });

beforeEach(() => useToastStore.setState({ toasts: [] }));
afterEach(() => vi.restoreAllMocks());

describe("a failed AI call", () => {
  it("named as a message: title, the service's reason, and a Try again that retries", () => {
    const spy = toast();
    const retry = vi.fn();
    const err = ai("model_error", "The model returned nothing.");
    expect(
      reportAiError(err, {
        title: "aiAction.draftChangesFailed" as MessageKey,
        retry,
      }),
    ).toBe(err);
    expect(spy.mock.calls[0][0]).toEqual({
      title: { key: "aiAction.draftChangesFailed" },
      description: "The model returned nothing.",
      variant: "destructive",
      action: { label: { key: "aiAction.tryAgain" }, onClick: retry },
    });
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      title: "Couldn't draft the changes",
      action: { label: "Try again" },
    });
  });

  it("named in words, as callers do today: the same title as before", () => {
    const spy = toast();
    reportAiError(ai("model_error", "Nothing came back."), {
      what: "regenerate Description",
      retry: () => {},
    });
    expect(spy.mock.calls[0][0].title).toBe("Couldn't regenerate Description");
    expect(spy.mock.calls[0][0].action?.label).toEqual({
      key: "aiAction.tryAgain",
    });
  });

  it("no Try again when trying again can't help, or there's nothing to retry", () => {
    const spy = toast();
    reportAiError(ai("invalid_input", "Too long.", false), {
      what: "x",
      retry: () => {},
    });
    reportAiError(ai("model_error", "Nothing.", true), { what: "x" });
    expect(spy.mock.calls.map(([t]) => t.action)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("the AI service out of reach: the app's own message for it", () => {
    const spy = toast();
    reportAiError(ai("network", "Couldn't reach the AI service. Try again."), {
      what: "x",
    });
    expect(spy.mock.calls[0][0].description).toEqual({
      key: "error.aiNetwork",
    });
  });

  it("a spent budget: the budget message with its reset date, as before", () => {
    const spy = toast();
    const resets = new Date("2027-01-01T00:00:00Z");
    reportAiError(ai("quota_exceeded", "Budget used.", false, resets), {
      what: "x",
    });
    expect(spy.mock.calls[0][0].description).toBe(
      `You've used your AI budget. It resets on ${resets.toLocaleDateString()}. You can keep editing by hand meanwhile.`,
    );
  });

  it("stopped: a message, not an error, and no button", () => {
    const spy = toast();
    const err = ai("aborted", "Stopped. Tokens already used still count.");
    expect(reportAiError(err, { what: "x", retry: () => {} })).toBe(err);
    expect(spy.mock.calls).toEqual([
      [
        {
          title: { key: "aiAction.stopped" },
          description: { key: "error.aiStopped" },
        },
      ],
    ]);
    expect(useToastStore.getState().toasts[0].title).toBe("Stopped");
  });
});

describe("its words", () => {
  it("are the same in English as before, and Thai when chosen", () => {
    const english: [string, string][] = [
      ["aiAction.stopped", "Stopped"],
      ["aiAction.tryAgain", "Try again"],
      ["aiAction.draftChangesFailed", "Couldn't draft the changes"],
    ];
    for (const [key, text] of english)
      expect(translate(key as MessageKey)).toBe(text);
    useLocaleStore.setState({ locale: "th" });
    for (const [key] of english)
      expect(translate(key as MessageKey)).toMatch(/[\u0E00-\u0E7F]/);
  });
});
