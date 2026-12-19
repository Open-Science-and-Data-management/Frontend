import { sameValue } from "@/utils/sameValue";

/**
 * Three-way merge of a draft (audit F8, F20): `base` is what both sides
 * started from, `mine` is the person's copy, `theirs` is the server's (an
 * AI redraft, another tab's save).
 *
 * - A part only one side changed takes that side's value.
 * - Objects merge key by key, all the way down, so two edits to different
 *   fields of the same research output both survive.
 * - Lists of items with ids (datasets, contributors, costs, distributions)
 *   merge item by item, matched by id, not by position: adding, removing or
 *   reordering on one side doesn't scramble the other side's edits.
 * - When both sides changed the same leaf, the person's edit wins: it's the
 *   later, deliberate one, and the AI or the other tab's value is what they
 *   chose to replace.
 * - An item one side deleted and the other edited is kept with the edit: an
 *   edit is never thrown away silently.
 *
 * Other lists (of plain values, or items without ids) are one value.
 */
export const merge3 = <T>(base: T, mine: T, theirs: T): T =>
  mergeValue(base, mine, theirs) as T;

const ID_KEYS = [
  "dataset_id",
  "contributor_id",
  "cost_id",
  "distribution_id",
] as const;

type Item = Record<string, unknown>;

const isRecord = (value: unknown): value is Item =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  !(value instanceof Date);

const mergeValue = (base: unknown, mine: unknown, theirs: unknown): unknown => {
  if (sameValue(mine, theirs)) return theirs;
  if (sameValue(mine, base)) return theirs;
  if (sameValue(theirs, base)) return mine;
  // Both sides changed it.
  if (isRecord(mine) && isRecord(theirs))
    return mergeRecords(isRecord(base) ? base : {}, mine, theirs);
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const before = Array.isArray(base) ? base : [];
    const key = idKeyOf([before, mine, theirs]);
    if (key) return mergeById(before as Item[], mine as Item[], theirs as Item[], key);
  }
  return mine;
};

const mergeRecords = (base: Item, mine: Item, theirs: Item): Item => {
  const merged: Item = {};
  const keys = new Set([
    ...Object.keys(theirs),
    ...Object.keys(mine),
    ...Object.keys(base),
  ]);
  keys.forEach((key) => {
    const value = mergeValue(base[key], mine[key], theirs[key]);
    if (value !== undefined) merged[key] = value;
  });
  return merged;
};

/** The id every item of every list carries, uniquely, if there is one. */
const idKeyOf = (lists: unknown[][]) =>
  ID_KEYS.find((key) =>
    lists.every((list) => {
      const ids = list.map((item) =>
        isRecord(item) && typeof item[key] === "string" ? item[key] : null,
      );
      return !ids.includes(null) && new Set(ids).size === ids.length;
    }),
  );

const mergeById = (
  base: Item[],
  mine: Item[],
  theirs: Item[],
  key: string,
): Item[] => {
  const byId = (list: Item[]) => new Map(list.map((item) => [item[key] as string, item]));
  const was = byId(base);
  const ours = byId(mine);
  const theirsById = byId(theirs);

  // Their order first; each item merged, or dropped where a side deleted it.
  const merged: Item[] = [];
  theirs.forEach((item) => {
    const id = item[key] as string;
    const before = was.get(id);
    const mineItem = ours.get(id);
    if (mineItem) {
      merged.push(mergeValue(before, mineItem, item) as Item);
    } else if (!before) {
      merged.push(item); // they added it
    } else if (!sameValue(item, before)) {
      // We deleted it, they edited it: keep their edit.
      merged.push(item);
    }
    // else: we deleted it and they didn't touch it.
  });

  // Ours that they don't have: added here, or edited here after they
  // deleted it. Each goes after the item that precedes it here.
  mine.forEach((item, index) => {
    const id = item[key] as string;
    if (theirsById.has(id)) return;
    const before = was.get(id);
    if (before && sameValue(item, before)) return; // they deleted it, untouched here
    const previous = index > 0 ? (mine[index - 1][key] as string) : null;
    const after = previous ? merged.findIndex((m) => m[key] === previous) : -1;
    const at = !previous ? 0 : after >= 0 ? after + 1 : merged.length;
    merged.splice(at, 0, item);
  });
  return merged;
};
