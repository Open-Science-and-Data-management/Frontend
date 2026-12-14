import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/utils/cn";
import { Chip } from "@/components/ui/chip";
import { t, type DccOption } from "@/config/dcc/types";
import { messages, translate as tr, type MessageKey } from "@/i18n";

/** Short names for the plan fields the checklist shows or writes to. */
export const fieldLabel = (field: string): string => {
  const key = `dcc.field.${field}`;
  return key in messages ? tr(key as MessageKey) : field;
};

interface DccOptionCardProps {
  option: DccOption;
  selected: boolean;
  multi: boolean;
  badge?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export const DccOptionCard: React.FC<DccOptionCardProps> = ({
  option,
  selected,
  multi,
  badge,
  disabled,
  onSelect,
}) => {
  const targets = [
    ...new Set((option.writes ?? []).map((w) => fieldLabel(w.field))),
  ];
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "border-primary bg-primary/5" : "border-input hover:bg-accent",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border",
            multi ? "rounded" : "rounded-full",
            selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input",
          )}
        >
          {selected && <Check className="h-3 w-3" />}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t(option.label)}</span>
            {badge && <Chip variant="ok">{badge}</Chip>}
          </div>
          <p className="text-sm text-muted-foreground">{t(option.summary)}</p>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <ul className="space-y-1">
              {option.pros.map((p, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden="true" className="text-ok">+</span>
                  <span>{t(p)}</span>
                </li>
              ))}
            </ul>
            <ul className="space-y-1">
              {option.cons.map((c, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden="true" className="text-warn">&minus;</span>
                  <span>{t(c)}</span>
                </li>
              ))}
            </ul>
          </div>
          {targets.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {tr("dcc.writesTo", { targets: targets.join(", ") })}
            </p>
          )}
        </div>
      </div>
    </button>
  );
};
