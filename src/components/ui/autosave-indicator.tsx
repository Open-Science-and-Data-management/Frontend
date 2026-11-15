import * as React from "react";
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
}> = ({ state, heldBack, onRetry }) => {
  const base = "flex items-center gap-1.5 text-xs";

  if (state === "saving" || state === "unsaved")
    return (
      <span className={`${base} text-muted-foreground`} aria-live="polite">
        <Loader2 className="h-3 w-3 animate-spin" />
        Saving…
      </span>
    );

  if (state === "error")
    return (
      <span className={`${base} text-destructive`} aria-live="polite">
        <AlertTriangle className="h-3 w-3" />
        Not saved
        <button
          type="button"
          onClick={onRetry}
          className="font-medium underline underline-offset-2"
        >
          Retry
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
          Saved, except {first.label} ({first.reason})
          {rest.length > 0 && ` and ${rest.length} more`}
        </span>
      </span>
    );
  }

  return (
    <span className={`${base} text-muted-foreground`} aria-live="polite">
      <Check className="h-3 w-3 text-ok" />
      Saved
    </span>
  );
};
