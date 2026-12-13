import { DCC_CHECKLIST } from "./index";
import type { DccAnswer } from "./types";

/** What one answer says, in English; "" when it says nothing. */
const sayAnswer = (
  item: (typeof DCC_CHECKLIST)[number],
  answer: DccAnswer,
): string => {
  if (answer.status !== "answered") return "";
  const other = answer.other_text?.trim();
  if (other) return other;
  return (item.options ?? [])
    .filter((o) => answer.option_ids.includes(o.id))
    .map((o) => o.label.en)
    .join(", ");
};

/**
 * The researcher's DCC answers as one English direction for the AI, in
 * checklist order, e.g. "DCC 7.1 (With whom ...): Anyone, openly."
 * Skipped answers and answers with nothing to say are left out.
 */
export const answersToDirection = (
  answers: Record<string, DccAnswer>,
): string =>
  DCC_CHECKLIST.flatMap((item) => {
    const answer = answers[item.id];
    const said = answer ? sayAnswer(item, answer) : "";
    return said ? [`DCC ${item.id} (${item.prompt.en}): ${said}.`] : [];
  }).join(" ");
