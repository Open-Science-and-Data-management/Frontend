import React from "react";
import { cn } from "@/utils/cn";
import { DCC_SECTIONS } from "@/config/dcc";
import { sectionStatus } from "@/config/dcc/progress";
import { t, type DccAnswer } from "@/config/dcc/types";

interface DccSectionTabsProps {
  active: number;
  answers: Record<string, DccAnswer>;
  onChange: (section: number) => void;
}

const MARK = { done: "✓", partial: "◐", empty: "○" } as const;
const STATE_LABEL = {
  done: "ตอบครบแล้ว",
  partial: "ตอบบางข้อ",
  empty: "ยังไม่ได้ตอบ",
} as const;

export const DccSectionTabs: React.FC<DccSectionTabsProps> = ({
  active,
  answers,
  onChange,
}) => (
  <div role="tablist" aria-label="หมวดของ DCC Checklist" className="flex flex-wrap gap-2">
    {DCC_SECTIONS.map(({ section, title }) => {
      const status = sectionStatus(answers, section);
      return (
        <button
          key={section}
          type="button"
          role="tab"
          aria-selected={active === section}
          onClick={() => onChange(section)}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            active === section
              ? "border-primary bg-primary/5 font-medium"
              : "border-input hover:bg-accent",
          )}
        >
          <span aria-hidden="true">{MARK[status]}</span>
          <span className="sr-only">{STATE_LABEL[status]}</span>
          {section}. {t(title)}
        </button>
      );
    })}
  </div>
);
