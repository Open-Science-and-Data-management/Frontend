import { asAiError, type AiError } from "@/api/aiContract";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { errorText } from "@/api/errorText";
import type { Message, MessageKey } from "@/i18n";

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
 * Tells the person an AI call failed — or was stopped, which isn't a
 * failure — and offers to try again only when trying again could help.
 */
export const reportAiError = (
  err: unknown,
  opts: FailedAction & { retry?: () => void },
) => {
  const e = asAiError(err);
  const { toast } = useToastStore.getState();
  if (e.code === "aborted") {
    toast({ title: { key: "aiAction.stopped" }, description: aiReason(e) });
    return e;
  }
  toast({
    title: "title" in opts ? { key: opts.title } : `Couldn't ${opts.what}`,
    description: aiReason(e),
    variant: "destructive",
    action:
      e.retryable && opts.retry
        ? { label: { key: "aiAction.tryAgain" }, onClick: opts.retry }
        : undefined,
  });
  return e;
};

/**
 * After every AI call, ask the server what's left. Its count is the truth —
 * including for calls that were stopped or failed part-way.
 */
export const syncQuota = () => void useQuotaStore.getState().refresh();
