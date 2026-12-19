import * as React from "react";
import { translate as tr } from "@/i18n";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import type { HeldItem } from "@/store/heldBack";

/**
 * The open draft's real save state, as the store last heard it from the
 * server. It never says "Saved" for a save that didn't happen.
 */
export const AutosaveIndicator: React.FC<{
  state: "saved" | "saving" | "unsaved" | "error";
  heldBack: HeldItem[];
  onRetry: () => void;
  /** Saving waits on the person's picks between clashing values (F8). */
  waitingOnChoices?: boolean;
}> = ({ state, heldBack, onRetry, waitingOnChoices }) => {
  const base = "flex items-center gap-1.5 text-xs";

  if (waitingOnChoices && state !== "saved")
    return (
      <span className={`${base} text-warn`} aria-live="polite">
        <AlertTriangle className="h-3 w-3" />
        {tr("conflict.unsaved")}
      </span>
    );

  if (state === "saving" || state === "unsaved")
    return (
      <span className={`${base} text-muted-foreground`} aria-live="polite">
        <Loader2 className="h-3 w-3 animate-spin" />
        {tr("save.saving")}
      </span>
    );

  if (state === "error")
    return (
      <span className={`${base} text-destructive`} aria-live="polite">
        <AlertTriangle className="h-3 w-3" />
        {tr("save.notSaved")}
        <button
          type="button"
          onClick={onRetry}
          className="font-medium underline underline-offset-2"
        >
          {tr("save.retry")}
        </button>
      </span>
    );

  if (heldBack.length > 0) {
    const [first, ...rest] = heldBack;
    return (
      <span
        className={`${base} max-w-xs text-warn`}
        aria-live="polite"
        title={heldBack.map((h) => `${h.label}: ${h.reason}`).join("\n")}
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span>
          {tr("save.savedExcept", { label: first.label, reason: first.reason })}
          {rest.length > 0 && tr("save.andMore", { count: rest.length })}
        </span>
      </span>
    );
  }

  return (
    <span className={`${base} text-muted-foreground`} aria-live="polite">
      <Check className="h-3 w-3 text-ok" />
      {tr("save.saved")}
    </span>
  );
};
