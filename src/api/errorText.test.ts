import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/http";
import { AiError } from "@/api/aiContract";
import { errorText } from "@/api/errorText";
import { messages, useLocaleStore, translate } from "@/i18n";

/**
 * F11/F17 phase 1: what to show for a failure. A code the app knows (and
 * wrote the message for itself) becomes a message in the chosen language;
 * anything else keeps the words it came with. The error itself, its code and
 * its own message are always handed back too.
 */

const api = (code: string, message: string, status = 0) =>
  new ApiError({ status, code, message });
const ai = (
  code: ConstructorParameters<typeof AiError>[0]["code"],
  userMessage: string,
) => new AiError({ code, retryable: true, userMessage });

describe("codes the app knows", () => {
  const cases: [string, Error, string, string][] = [
    [
      "signed out",
      api(
        "not_signed_in",
        "Your session has ended. Please sign in again.",
        401,
      ),
      "error.notSignedIn",
      "Your session has ended. Please sign in again.",
    ],
    [
      "server out of reach",
      api(
        "network",
        "Couldn't reach the server. Check your connection and try again.",
      ),
      "error.network",
      "Couldn't reach the server. Check your connection and try again.",
    ],
    [
      "a reply that can't be read",
      api(
        "invalid_response",
        "The server sent a response the app couldn't read.",
        200,
      ),
      "error.invalidResponse",
      "The server sent a response the app couldn't read.",
    ],
    [
      "an AI call stopped",
      ai("aborted", "Stopped. Tokens already used still count."),
      "error.aiStopped",
      "Stopped. Tokens already used still count.",
    ],
    [
      "AI service out of reach",
      ai("network", "Couldn't reach the AI service. Try again."),
      "error.aiNetwork",
      "Couldn't reach the AI service. Try again.",
    ],
  ];
  for (const [what, err, key, english] of cases) {
    it(`${what}: a message to translate, with the error, its code and own words kept`, () => {
      const text = errorText(err);
      expect(text.message).toEqual({ key });
      expect(text.cause).toBe(err);
      expect(text.code).toBe((err as ApiError | AiError).code);
      expect(text.detail).toBe(err.message);
      // The English is what the app says for it today.
      expect(translate(key as never)).toBe(english);
      useLocaleStore.setState({ locale: "th" });
      expect(translate(key as never)).not.toBe(english);
      expect(translate(key as never)).toMatch(/[\u0E00-\u0E7F]/);
    });
  }
});

describe("everything else keeps its own words", () => {
  it("a server code the app has no message for", () => {
    const err = api("file_too_large", "File exceeds 20 MB", 413);
    expect(errorText(err)).toEqual({
      message: "File exceeds 20 MB",
      code: "file_too_large",
      detail: "File exceeds 20 MB",
      cause: err,
    });
  });

  it("a code isn't guessed from the words: a server error that reads like a network one", () => {
    const err = api(
      "http_502",
      "Couldn't reach the server. Check your connection and try again.",
      502,
    );
    expect(errorText(err).message).toBe(
      "Couldn't reach the server. Check your connection and try again.",
    );
    expect(errorText(err).code).toBe("http_502");
  });

  it("an AI failure that carries the server's explanation", () => {
    const err = ai("model_error", "The model returned an empty answer.");
    expect(errorText(err).message).toBe("The model returned an empty answer.");
    expect(errorText(err).code).toBe("model_error");
  });

  it("a spent AI budget keeps its words (its reset date needs date formatting, not built yet)", () => {
    const err = ai("quota_exceeded", "Monthly AI budget used.");
    expect(errorText(err).message).toBe("Monthly AI budget used.");
  });

  it("a code named like something every object has (constructor, toString): its own words", () => {
    for (const code of ["constructor", "toString", "__proto__"]) {
      expect(errorText(api(code, "Server said so", 400)).message).toBe(
        "Server said so",
      );
      expect(errorText(ai(code as never, "AI said so")).message).toBe(
        "AI said so",
      );
    }
  });

  it("an error with no code", () => {
    const err = new Error("Something specific broke");
    expect(errorText(err)).toEqual({
      message: "Something specific broke",
      code: null,
      detail: "Something specific broke",
      cause: err,
    });
  });

  it("a thrown value that isn't an error: the general message, the value kept", () => {
    expect(errorText("boom")).toEqual({
      message: { key: "error.unknown" },
      code: null,
      detail: null,
      cause: "boom",
    });
    expect(errorText(undefined).message).toEqual({ key: "error.unknown" });
    expect(translate("error.unknown" as never)).toBe("Please try again.");
  });

  it("an error with no words of its own: the general message", () => {
    expect(errorText(api("http_500", "", 500)).message).toEqual({
      key: "error.unknown",
    });
  });
});

describe("the messages it uses", () => {
  it("are all in the dictionary", () => {
    for (const key of [
      "error.unknown",
      "error.notSignedIn",
      "error.network",
      "error.invalidResponse",
      "error.aiStopped",
      "error.aiNetwork",
    ])
      expect(key in messages).toBe(true);
  });
});
