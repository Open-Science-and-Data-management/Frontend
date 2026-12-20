import * as React from "react";
import { Sparkles } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { useT } from "@/i18n";
import { useDates } from "@/i18n/dates";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { cn } from "@/utils/cn";

interface QuotaIndicatorProps {
  className?: string;
}

/** The budget as the server last reported it, or null while it hasn't. */
const useQuota = () => {
  const quota = useQuotaStore((s) => s.quota);
  const status = useQuotaStore((s) => s.status);
  return { quota, status };
};

/** Shown in place of a number the server hasn't given yet. */
const Pending: React.FC<{ status: string; className?: string }> = ({
  status,
  className,
}) => {
  const say = useT();
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground",
        className,
      )}
      data-testid="quota-left"
    >
      <Sparkles className="h-3.5 w-3.5" />
      {status === "error" ? say("quota.unavailable") : say("quota.loading")}
    </div>
  );
};

// The server reports a limit of 0 for an account with no limit.
const quotaState = (used: number, limit: number) => {
  if (limit === 0)
    return {
      unlimited: true,
      left: Infinity,
      pct: 0,
      isEmpty: false,
      isLow: false,
    };
  const left = Math.max(0, limit - used);
  return {
    unlimited: false,
    left,
    pct: Math.min(100, (used / limit) * 100),
    isEmpty: left === 0,
    isLow: left > 0 && left / limit <= 0.2,
  };
};

// A reset date only when the server has one: the policy isn't settled, and
// promising "the 1st" would be making it up.
const useTooltipText = () => {
  const say = useT();
  const dates = useDates();
  return (used: number, limit: number, resetsAt: Date | null) =>
    limit === 0
      ? say("quota.usedNoLimit", { used: used.toLocaleString() })
      : resetsAt
        ? say("quota.usedOfResets", {
            used: used.toLocaleString(),
            limit: limit.toLocaleString(),
            date: dates.date(resetsAt, "system"),
          })
        : say("quota.usedOf", {
            used: used.toLocaleString(),
            limit: limit.toLocaleString(),
          });
};

export const QuotaIndicator: React.FC<QuotaIndicatorProps> = ({
  className,
}) => {
  const { quota, status } = useQuota();
  const say = useT();
  const tooltipText = useTooltipText();
  if (!quota) return <Pending status={status} className={className} />;
  const { used, limit, resets_at } = quota;
  const { left, isEmpty, isLow } = quotaState(used, limit);

  return (
    <Tooltip content={tooltipText(used, limit, resets_at)}>
      <div
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
          isEmpty && "border-destructive/40 bg-destructive/10 text-destructive",
          isLow && !isEmpty && "border-warn/40 bg-warn-subtle text-warn",
          !isLow && !isEmpty && "border-ai/30 bg-ai-subtle text-ai",
          className,
        )}
      >
        <Sparkles className="h-3.5 w-3.5" />
        {left === Infinity
          ? say("quota.unlimitedTokens")
          : say("quota.tokensLeft", { left: formatTokensLeft(left) })}
      </div>
    </Tooltip>
  );
};

/**
 * The always-on AI budget meter. It reads the store directly rather than
 * taking a value, so every screen shows the same number, and it flashes what
 * an AI run just cost — the moment the spend actually matters to the user.
 */
export const QuotaBar: React.FC<{ className?: string }> = ({ className }) => {
  const { quota, status } = useQuota();
  const say = useT();
  const tooltipText = useTooltipText();
  const used = quota?.used ?? 0;
  const limit = quota?.limit ?? 0;
  const { unlimited, left, pct, isEmpty, isLow } = quotaState(used, limit);

  const [spent, setSpent] = React.useState<number | null>(null);
  const previous = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!quota) return;
    // The first answer from the server is a reading, not a spend.
    const delta = previous.current === null ? 0 : used - previous.current;
    previous.current = used;
    if (delta <= 0) return;

    setSpent(delta);
    const timer = setTimeout(() => setSpent(null), 2600);
    return () => clearTimeout(timer);
  }, [quota, used]);

  if (!quota) return <Pending status={status} className={className} />;

  const tone = isEmpty
    ? "text-destructive"
    : isLow
      ? "text-warn"
      : "text-muted-foreground";

  return (
    <Tooltip content={tooltipText(used, limit, quota.resets_at)}>
      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 transition-colors",
          spent !== null && "border-ai/40 bg-ai-subtle",
          className,
        )}
      >
        <Sparkles
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            isEmpty ? "text-destructive" : isLow ? "text-warn" : "text-ai",
          )}
        />

        {!unlimited && (
          <div
            role="progressbar"
            aria-label={say("quota.meter")}
            aria-valuenow={used}
            aria-valuemin={0}
            aria-valuemax={limit}
            className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:block"
          >
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isEmpty ? "bg-destructive" : isLow ? "bg-warn" : "bg-ai",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        <span
          className={cn(
            "whitespace-nowrap text-xs font-medium tabular-nums",
            tone,
          )}
          data-testid="quota-left"
        >
          {isEmpty
            ? say("quota.noneLeft")
            : unlimited
              ? formatTokensLeft(left)
              : say("quota.left", { left: formatTokensLeft(left) })}
        </span>

        {/* Announced, not just shown: the cost of a run is easy to miss. */}
        <span aria-live="polite" className="sr-only">
          {spent !== null
            ? say("quota.spent", {
                spent: spent.toLocaleString(),
                left: formatTokensLeft(left),
              })
            : ""}
        </span>
        {spent !== null && (
          <span className="text-xs font-semibold tabular-nums text-ai">
            −{spent.toLocaleString()}
          </span>
        )}
      </div>
    </Tooltip>
  );
};
