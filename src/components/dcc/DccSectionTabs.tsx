import React from "react";
import { cn } from "@/utils/cn";
import { DCC_CHECKLIST, DCC_SECTIONS } from "@/config/dcc";
import { itemStatus, sectionStatus } from "@/config/dcc/progress";
import { t, type DccAnswer } from "@/config/dcc/types";
import { translate as tr, type MessageKey } from "@/i18n";

interface DccSectionTabsProps {
  active: number;
  answers: Record<string, DccAnswer>;
  onChange: (section: number) => void;
  className?: string;
}

const MARK = { done: "✓", partial: "◐", empty: "○" } as const;
const STATE_LABEL: Record<"done" | "partial" | "empty", MessageKey> = {
  done: "dcc.section.done",
  partial: "dcc.section.partial",
  empty: "dcc.section.empty",
};

/** Items in a section that are answered or skipped, out of all its items. */
const sectionProgress = (answers: Record<string, DccAnswer>, section: number) => {
  const items = DCC_CHECKLIST.filter((i) => i.section === section);
  const touched = items.filter((i) => itemStatus(answers, i.id) !== "unanswered");
  return `${touched.length}/${items.length}`;
};

/**
 * The checklist's sections. One list for every screen: a scrolling strip on
 * small screens, a vertical column from `lg` up. The page keeps it in view
 * while the person scrolls.
 */
export const DccSectionTabs: React.FC<DccSectionTabsProps> = ({
  active,
  answers,
  onChange,
  className,
}) => (
  <div
    role="tablist"
    aria-label={tr("dcc.sections")}
    className={cn(
      "-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0",
      className,
    )}
  >
    {DCC_SECTIONS.map(({ section, title }) => {
      const status = sectionStatus(answers, section);
      const selected = active === section;
      return (
        <button
          key={section}
          type="button"
          role="tab"
          aria-selected={selected}
          onClick={() => onChange(section)}
          className={cn(
            "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full lg:whitespace-normal",
            selected
              ? "bg-accent font-medium text-accent-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(status === "done" && "text-ok")}
          >
            {MARK[status]}
          </span>
          <span className="sr-only">{tr(STATE_LABEL[status])}</span>
          <span className="lg:flex-1">
            {section}. {t(title)}
          </span>
          <span className="text-xs text-muted-foreground">
            {sectionProgress(answers, section)}
          </span>
        </button>
      );
    })}
  </div>
);
