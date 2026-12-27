import React from "react";
import { AlertTriangle, Check, CloudOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDmpStore } from "@/store/dmpStore";
import { resolveConflict, usePlanSync } from "@/store/planSync";

/** Whether the open plan has reached the server, and what to do if it can't. */
export const ServerSaveIndicator: React.FC = () => {
  const dmpId = useDmpStore((s) => s.currentDmpId);
  const save = usePlanSync((s) => (dmpId ? s.saves[dmpId] : undefined));
  if (!dmpId || !save) return null;

  if (save.kind === "conflict")
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 text-xs text-warn"
      >
        <AlertTriangle className="h-3 w-3" />
        This plan was changed somewhere else.
        <Button
          size="sm"
          variant="outline"
          onClick={() => resolveConflict(dmpId, "theirs")}
        >
          Load the other version
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => resolveConflict(dmpId, "mine")}
        >
          Keep mine
        </Button>
      </div>
    );

  return (
    <span
      className="flex items-center gap-1.5 text-xs text-muted-foreground"
      aria-live="polite"
    >
      {save.kind === "saving" && (
        <>
          <Loader2 className="h-3 w-3 animate-spin" />
          Saving…
        </>
      )}
      {save.kind === "saved" && (
        <>
          <Check className="h-3 w-3 text-ok" />
          Saved to the server
        </>
      )}
      {save.kind === "offline" && (
        <>
          <CloudOff className="h-3 w-3 text-warn" />
          Not saved: can&apos;t reach the server. Trying again…
        </>
      )}
      {save.kind === "refused" && (
        <>
          <AlertTriangle className="h-3 w-3 text-warn" />
          Not saved. {save.message}
        </>
      )}
    </span>
  );
};
