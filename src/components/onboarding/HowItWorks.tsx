import React from "react";
import { CheckCircle2, FileText, Sparkles, Upload } from "lucide-react";
import { cn } from "@/utils/cn";
import { useT, type MessageKey } from "@/i18n";

/**
 * The flow, explained once. The public landing page, a new researcher's
 * first screen and the Help page all draw from here, so they can't drift.
 */
export const HOW_IT_WORKS_STEPS: {
  icon: typeof Upload;
  title: MessageKey;
  description: MessageKey;
}[] = [
  {
    icon: Upload,
    title: "howItWorks.upload",
    description: "howItWorks.uploadBody",
  },
  {
    icon: Sparkles,
    title: "howItWorks.drafts",
    description: "howItWorks.draftsBody",
  },
  {
    icon: CheckCircle2,
    title: "howItWorks.submit",
    description: "howItWorks.submitBody",
  },
];

export const FAQS: { q: MessageKey; a: MessageKey }[] = [
  { q: "faq.formats", a: "faq.formatsAnswer" },
  { q: "faq.aiSubmits", a: "faq.aiSubmitsAnswer" },
  { q: "faq.quota", a: "faq.quotaAnswer" },
  { q: "faq.editApproved", a: "faq.editApprovedAnswer" },
];

/** The three numbered steps, as cards. `compact` is the Help page's size. */
export const HowItWorksSteps: React.FC<{ compact?: boolean }> = ({
  compact,
}) => {
  const say = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {HOW_IT_WORKS_STEPS.map((step, i) => (
        <div
          key={step.title}
          className={cn("rounded-lg border bg-card", compact ? "p-4" : "p-5")}
        >
          <div
            className={cn("flex items-center gap-2", compact ? "mb-2" : "mb-3")}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full bg-muted text-xs font-semibold",
                compact ? "h-6 w-6" : "h-7 w-7",
              )}
            >
              {i + 1}
            </span>
            <step.icon className="h-4 w-4 text-primary" />
          </div>
          <h3 className={cn("font-semibold", compact && "text-sm")}>
            {say(step.title)}
          </h3>
          <p
            className={cn(
              "mt-1 text-muted-foreground",
              compact ? "text-xs" : "text-sm",
            )}
          >
            {say(step.description)}
          </p>
        </div>
      ))}
    </div>
  );
};

/** What to have ready, with room on the right for a contextual extra. */
export const WhatToPrepare: React.FC<{ aside?: React.ReactNode }> = ({
  aside,
}) => {
  const say = useT();
  return (
    <div className="flex flex-col items-center justify-between gap-4 rounded-lg border bg-muted/30 p-5 sm:flex-row">
      <div className="flex items-center gap-3">
        <FileText className="h-5 w-5 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">{say("howItWorks.prepare")}</p>
          <p className="text-xs text-muted-foreground">
            {say("howItWorks.prepareBody")}
          </p>
        </div>
      </div>
      {aside}
    </div>
  );
};

export const FaqList: React.FC = () => {
  const say = useT();
  return (
    <div className="space-y-4">
      {FAQS.map((faq) => (
        <div key={faq.q} className="rounded-lg border bg-card p-4">
          <p className="text-sm font-medium">{say(faq.q)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{say(faq.a)}</p>
        </div>
      ))}
    </div>
  );
};
