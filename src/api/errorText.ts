import { AiError, type AiErrorCode } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import type { Message, MessageKey } from "@/i18n";

/**
 * Failures whose words the app writes itself, by code: these can be shown
 * in the chosen language. Every other code (the server's own, an AI failure
 * the server explains) keeps the words it came with.
 */
const API_CODES: Partial<Record<string, MessageKey>> = {
  not_signed_in: "error.notSignedIn",
  network: "error.network",
  invalid_response: "error.invalidResponse",
};
const AI_CODES: Partial<Record<AiErrorCode, MessageKey>> = {
  aborted: "error.aiStopped",
  network: "error.aiNetwork",
};

/** What to show for a failure, with what it came from. */
export interface ErrorText {
  /** For the person: a message to translate, or the error's own words. */
  message: Message;
  /** The `ApiError` or `AiError` code, as it was; null for any other error. */
  code: string | null;
  /** The error's own words as thrown, whatever `message` says; null if none. */
  detail: string | null;
  /** The thrown value itself, unchanged. */
  cause: unknown;
}

const own = (key: string, table: Partial<Record<string, MessageKey>>) =>
  Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;

/**
 * What to tell the person about `err`. Decided by the error's code only,
 * never by its words; with no code the app knows, its own words; with no
 * words at all, the general "Please try again."
 */
export const errorText = (err: unknown): ErrorText => {
  const code =
    err instanceof ApiError || err instanceof AiError ? err.code : null;
  const detail = err instanceof Error && err.message ? err.message : null;
  const key =
    err instanceof AiError
      ? own(err.code, AI_CODES)
      : err instanceof ApiError
        ? own(err.code, API_CODES)
        : undefined;
  return {
    message: key ? { key } : (detail ?? { key: "error.unknown" }),
    code,
    detail,
    cause: err,
  };
};
