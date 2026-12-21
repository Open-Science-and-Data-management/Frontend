import * as React from "react";
import { X } from "lucide-react";
import { messageText, useT } from "@/i18n";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";

export const Toaster: React.FC = () => {
  const { toasts, dismiss } = useToastStore();
  // A part sent as a message is put into words here, in the language chosen
  // now, so it follows a change of language while it's on screen.
  const say = useT();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-lg border bg-card p-4 text-card-foreground shadow-lg",
            t.variant === "destructive" && "border-destructive",
          )}
        >
          <div className="flex-1">
            <p className="text-sm font-medium">
              {messageText(t.messages?.title ?? t.title, say)}
            </p>
            {t.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {messageText(t.messages?.description ?? t.description, say)}
              </p>
            )}
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="mt-2 text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                {messageText(t.messages?.actionLabel ?? t.action.label, say)}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label={say("toast.dismiss")}
            className="text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
