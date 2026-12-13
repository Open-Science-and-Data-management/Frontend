import type { DmpDraft } from "@/types/dmp";
import { DCC_CHECKLIST } from "./index";
import type { DccAnswer, DccItem, DccOption } from "./types";

export type ItemStatus = "unanswered" | "answered" | "skipped";
export type SectionStatus = "done" | "partial" | "empty";

export const itemStatus = (
  answers: Record<string, DccAnswer>,
  itemId: string,
): ItemStatus => answers[itemId]?.status ?? "unanswered";

export const sectionStatus = (
  answers: Record<string, DccAnswer>,
  section: number,
): SectionStatus => {
  const ids = DCC_CHECKLIST.filter((i) => i.section === section).map((i) => i.id);
  const handled = ids.filter((id) => itemStatus(answers, id) !== "unanswered").length;
  if (handled === 0) return "empty";
  return handled === ids.length ? "done" : "partial";
};

export const answeredCount = (answers: Record<string, DccAnswer>): number =>
  Object.values(answers).filter((a) => a.status === "answered").length;

/** Always computed from the draft passed in, never remembered. */
export const draftMatch = (item: DccItem, draft: DmpDraft): DccOption | undefined =>
  item.options?.find((o) => o.matches?.(draft));
