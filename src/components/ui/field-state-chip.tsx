import * as React from "react";
import { translate as tr, type MessageKey } from "@/i18n";
import { Sparkles, UserCheck, Lock } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import type { FieldPermission } from "@/config/field-policy";

export type FieldChipState = FieldPermission;

interface FieldStateChipProps {
  state: FieldChipState;
}

const CONFIG: Record<
  FieldChipState,
  { label: MessageKey; variant: "ai" | "warn" | "neutral" | "ok"; icon: React.ReactNode }
> = {
  ai: { label: "chip.ai", variant: "ai", icon: <Sparkles className="h-3 w-3" /> },
  // AI may suggest these but never fills them on its own — a person writes
  // them. They're no longer confirmed field-by-field.
  human: { label: "chip.human", variant: "warn", icon: <UserCheck className="h-3 w-3" /> },
  locked: { label: "chip.locked", variant: "neutral", icon: <Lock className="h-3 w-3" /> },
};

export const FieldStateChip: React.FC<FieldStateChipProps> = ({ state }) => {
  const { label, variant, icon } = CONFIG[state];
  return (
    <Chip variant={variant}>
      {icon}
      {tr(label)}
    </Chip>
  );
};
