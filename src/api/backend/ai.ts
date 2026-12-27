import {
  AiError,
  type AiErrorCode,
  type AiQuota,
  type AiUsage,
  NO_USAGE,
  totalTokens,
} from "@/api/aiContract";
import {
  describeDirection,
  type RegenerateDirection,
  type RegenerateResult,
} from "@/api/aiApi";
import type { ProposalAnalysis } from "@/api/backend/analysis";
import {
  authorised,
  isStopped,
  jsonBody,
  readEvents,
  requestJson,
  RequestError,
} from "@/api/backend/http";
import type { RegenerateMode } from "@/config/field-policy";

const MESSAGES: Record<string, [AiErrorCode, boolean, string]> = {
  proposal_unreadable: [
    "invalid_input",
    false,
    "There's no readable text in this file. If it's a scan, upload a version with real text.",
  ],
  proposal_too_long: [
    "invalid_input",
    false,
    "This proposal is too long for the AI to read (over 100,000 characters).",
  ],
  quota_exceeded: [
    "quota_exceeded",
    false,
    "You've used your AI budget for this month.",
  ],
  ai_rate_limited: [
    "rate_limited",
    true,
    "The AI service is busy. Wait a moment and try again.",
  ],
  ai_auth_failed: [
    "model_error",
    false,
    "The server's AI key was refused. Ask whoever runs the server to check AI_API_KEY.",
  ],
  ai_payment_required: [
    "model_error",
    false,
    "The server's AI account is out of credit.",
  ],
};

const aiErrorFrom = (
  code: string,
  resetsAt?: unknown,
  usage?: AiUsage,
): AiError => {
  const [kind, retryable, userMessage] = MESSAGES[code] ?? [
    "model_error",
    true,
    "The AI couldn't finish this. Try again.",
  ];
  return new AiError({
    code: kind,
    retryable,
    userMessage,
    resets_at: resetsAt instanceof Date ? resetsAt : null,
    usage,
  });
};

const asAiFailure = (err: unknown): unknown => {
  if (isStopped(err))
    return new AiError({
      code: "aborted",
      retryable: true,
      userMessage: "Stopped. Tokens already used still count.",
    });
  if (!(err instanceof RequestError)) return err;
  if (err.status === 0)
    return new AiError({
      code: "network",
      retryable: true,
      userMessage: err.message,
    });
  if (err.status === 400 || err.status === 404)
    return new AiError({
      code: "invalid_input",
      retryable: false,
      userMessage: err.message,
    });
  return aiErrorFrom(err.code, err.extra.resets_at);
};

export interface AnalysisRun {
  analysis: ProposalAnalysis;
  /** The plan the server made, or redrafted, for this proposal. */
  dmpId: string;
  usage: AiUsage;
}

export const analyzeUploadedProposal = async (input: {
  projectId: string;
  fileId: string;
  dmpId?: string;
  direction?: string;
  signal?: AbortSignal;
  onWriting?: () => void;
}): Promise<AnalysisRun> => {
  try {
    const res = await authorised(
      `/projects/${input.projectId}/ai/analyze-proposal`,
      {
        method: "POST",
        body: JSON.stringify({
          file_id: input.fileId,
          dmp_id: input.dmpId,
          direction: input.direction?.trim().slice(0, 2000) || undefined,
        }),
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        signal: input.signal,
      },
    );
    for await (const event of readEvents(res.body!)) {
      const usage = (event.usage as AiUsage | undefined) ?? NO_USAGE;
      if (event.event === "delta") input.onWriting?.();
      if (event.event === "error")
        throw aiErrorFrom(String(event.code), event.resets_at, usage);
      if (event.event === "done")
        return {
          analysis: event.dmp as ProposalAnalysis,
          dmpId: String(event.dmp_id),
          usage,
        };
    }
    throw aiErrorFrom("ai_stream_error");
  } catch (err) {
    throw asAiFailure(err);
  }
};

const MAX_FIELD_CHARS = 1000;

export const regenerateRemoteField = async (
  label: string,
  text: string,
  direction: RegenerateDirection,
  mode: RegenerateMode,
): Promise<RegenerateResult> => {
  if (text.length > MAX_FIELD_CHARS)
    throw new AiError({
      code: "invalid_input",
      retryable: false,
      userMessage: `The AI can rewrite up to ${MAX_FIELD_CHARS.toLocaleString()} characters at a time. This text has ${text.length.toLocaleString()}.`,
    });
  const keepMeaning =
    mode === "polish"
      ? " Change the wording only: keep the meaning, and add nothing."
      : "";
  try {
    const { results, usage } = await requestJson<{
      results: { id: string; value: string }[];
      usage: AiUsage | null;
    }>(
      "POST",
      "/ai/regenerate-field",
      jsonBody({
        items: [{ id: "field", field: label, data: text }],
        prompt: `Rewrite: ${describeDirection(direction)}.${keepMeaning}`.slice(
          0,
          1000,
        ),
        language: /[\u0E00-\u0E7F]/.test(text) ? "th" : "en",
      }),
    );
    const spent = usage ?? NO_USAGE;
    return {
      text: results[0].value,
      usage: spent,
      token_count: totalTokens(spent),
    };
  } catch (err) {
    throw asAiFailure(err);
  }
};

export const fetchRemoteQuota = async (): Promise<AiQuota> => {
  const quota = await requestJson<AiQuota>("GET", "/ai/quota");
  // The server's way of saying there is no limit.
  return { ...quota, unlimited: quota.limit === 0 };
};
