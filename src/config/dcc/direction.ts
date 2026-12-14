import { DCC_CHECKLIST } from "./index";
import { optionLabel } from "./options";
import type { DccAnswer, DccSuggestion } from "./types";

/** What one answer says, in English; "" when it says nothing. */
const sayAnswer = (
  answer: DccAnswer,
  suggestions: Record<string, DccSuggestion>,
): string => {
  if (answer.status !== "answered") return "";
  const other = answer.other_text?.trim();
  if (other) return other;
  return answer.option_ids
    .map((id) => optionLabel(answer.item_id, id, suggestions)?.en)
    .filter((label): label is string => Boolean(label))
    .join(", ");
};

/**
 * The researcher's DCC answers as one English direction for the AI, in
 * checklist order, e.g. "DCC 7.1 (With whom ...): Anyone, openly."
 * Skipped answers and answers with nothing to say are left out. Options the
 * AI suggested are named by the suggestion's own labels.
 */
export const answersToDirection = (
  answers: Record<string, DccAnswer>,
  suggestions: Record<string, DccSuggestion> = {},
): string =>
  DCC_CHECKLIST.flatMap((item) => {
    const answer = answers[item.id];
    const said = answer ? sayAnswer(answer, suggestions) : "";
    return said ? [`DCC ${item.id} (${item.prompt.en}): ${said}.`] : [];
  }).join(" ");
