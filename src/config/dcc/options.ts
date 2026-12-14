import { DCC_CHECKLIST, itemById } from "./index";
import type { Bilingual, DccItem, DccOption, DccSuggestion } from "./types";

/** An item writes to the plan when any of its registry options has writes. */
export const itemWrites = (item: DccItem): boolean =>
  (item.options ?? []).some((o) => (o.writes?.length ?? 0) > 0);

/** Items whose options write to the plan; AI options are never used on these. */
export const WRITE_ITEM_IDS: ReadonlySet<string> = new Set(
  DCC_CHECKLIST.filter(itemWrites).map((i) => i.id),
);

/**
 * The options to offer for an item. A suggestion's own options replace the
 * registry's, except on items that write to the plan: there only the
 * registry's options exist, so a choice always writes what the registry says.
 */
export const optionsFor = (item: DccItem, suggestion?: DccSuggestion): DccOption[] =>
  suggestion?.options?.length && !itemWrites(item)
    ? suggestion.options
    : (item.options ?? []);

/**
 * The label of an option an answer names: the suggestion's options first,
 * then the registry's. Undefined when neither knows the id.
 */
export const optionLabel = (
  itemId: string,
  optionId: string,
  suggestions: Record<string, DccSuggestion> = {},
): Bilingual | undefined => {
  const item = itemById(itemId);
  if (!item) return undefined;
  const suggested = itemWrites(item) ? [] : (suggestions[itemId]?.options ?? []);
  return (
    suggested.find((o) => o.id === optionId) ??
    item.options?.find((o) => o.id === optionId)
  )?.label;
};
