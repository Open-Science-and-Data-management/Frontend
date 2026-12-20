import type { MessageDescriptor, MessageKey } from "@/i18n";
import type { EvidenceRequirement } from "@/config/task-evidence";
import type { PlanMode } from "@/types/project";

type Keyed = MessageDescriptor & { key: MessageKey };

/**
 * What each evidence requirement is called and asks for, as messages: the
 * words REQUIREMENT_COPY holds, in the chosen language. The rule of which
 * applies stays in config/task-evidence.ts; a test holds the English here
 * to the words there.
 */
export const requirementMessages: Record<
  EvidenceRequirement,
  { label: Keyed; hint: Keyed }
> = {
  declared: {
    label: { key: "task.requirement.declared.label" },
    hint: { key: "task.requirement.declared.hint" },
  },
  evidence_linked: {
    label: { key: "task.requirement.evidence_linked.label" },
    hint: { key: "task.requirement.evidence_linked.hint" },
  },
  system_verified: {
    label: { key: "task.requirement.system_verified.label" },
    hint: { key: "task.requirement.system_verified.hint" },
  },
};

/** `requirementHint`, as a message: why a task can't be closed yet. */
export const requirementHintMessage = (
  requirement: EvidenceRequirement,
  mode: PlanMode = "institutional",
): Keyed =>
  requirement === "system_verified" && mode === "independent"
    ? { key: "task.requirement.system_verified.independentHint" }
    : requirementMessages[requirement].hint;
