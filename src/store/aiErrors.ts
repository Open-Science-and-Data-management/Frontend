import { AiError } from "@/api/aiContract";
import { ApiError } from "@/api/http";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { errorText } from "@/api/errorText";
import type { Message, MessageKey } from "@/i18n";
import { AnalyzeProposalError, isRetryUnsafe } from "@/store/aiFailures";

/** What to say when the budget is spent — a reset date only if the server gave one. */
export const quotaSpentMessage = (resetsAt: Date | null) =>
  resetsAt
    ? `You've used your AI budget. It resets on ${resetsAt.toLocaleDateString()}. You can keep editing by hand meanwhile.`
    : "You've used your AI budget. You can keep editing by hand.";

/** The words a person sees for a failed AI call. */
export const describeAiError = (err: AiError) =>
  err.code === "quota_exceeded" ? quotaSpentMessage(err.resets_at) : err.userMessage;

/**
 * What failed: a message ({ key }) put into words in the chosen language,
 * or, as callers have named it so far, in words ("regenerate tasks", shown
 * as "Couldn't regenerate tasks").
 */
type FailedAction = { title: MessageKey } | { what: string };

/**
 * The reason under the title: the budget message (with its reset date) for
 * a spent budget, else the app's own words where it has them for the code,
 * else the service's.
 */
const aiReason = (e: AiError): Message =>
  e.code === "quota_exceeded" ? describeAiError(e) : errorText(e).message;

/**
 * Whether trying again could help, and is safe: never for a failure marked
 * unsafe (the AI already ran) or for one `analyzeProposal` stopped on;
 * for the AI service, as it says; for the server, only a dropped
 * connection or its own failure (5xx), since any other refusal would come
 * back the same; for any other Error, yes, as before; for a thrown value
 * that isn't an Error, no: nothing says it's safe.
 */
const retrySafe = (err: unknown) => {
  if (isRetryUnsafe(err)) return false;
  if (err instanceof AiError) return err.retryable;
  if (err instanceof ApiError)
    return err.code === "network" || err.status >= 500;
  if (err instanceof AnalyzeProposalError) return false;
  return err instanceof Error;
};

/**
 * Tells the person an AI call failed — or was stopped, which isn't a
 * failure — and offers to try again only when trying again could help.
 * A failure that isn't the AI service's (the server refusing, the app
 * stopping) is told as what it is, through `errorText`: never as the AI
 * being out of reach. Hands back what it was given.
 */
export const reportAiError = (
  err: unknown,
  opts: FailedAction & { retry?: () => void },
) => {
  const { toast } = useToastStore.getState();
  if (err instanceof AiError && err.code === "aborted") {
    toast({ title: { key: "aiAction.stopped" }, description: aiReason(err) });
    return err;
  }
  toast({
    title: "title" in opts ? { key: opts.title } : `Couldn't ${opts.what}`,
    description: err instanceof AiError ? aiReason(err) : errorText(err).message,
    variant: "destructive",
    action:
      opts.retry && retrySafe(err)
        ? { label: { key: "aiAction.tryAgain" }, onClick: opts.retry }
        : undefined,
  });
  return err;
};

/**
 * After every AI call, ask the server what's left. Its count is the truth —
 * including for calls that were stopped or failed part-way.
 */
export const syncQuota = () => void useQuotaStore.getState().refresh();
