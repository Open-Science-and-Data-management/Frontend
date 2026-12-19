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
  merge3Detailed(base, mine, theirs).merged;

/**
 * Where a conflict is: object keys, and for lists of items with ids the
 * item's id (never its position, which the other side may have changed).
 */
export type PathSegment = string | { idKey: string; id: string };

/**
 * A part both sides changed, differently (audit F8). `merged` holds the
 * person's value there (or, for an item one side deleted, the edited
 * item), so nothing is lost while the person decides; the other values are
 * kept here. `undefined` means absent: a field removed, an item deleted.
 */
export interface MergeConflict {
  path: PathSegment[];
  base: unknown;
  mine: unknown;
  theirs: unknown;
}

/** The merge, and every place both sides changed differently. */
export const merge3Detailed = <T>(
  base: T,
  mine: T,
  theirs: T,
): { merged: T; conflicts: MergeConflict[] } => {
  const conflicts: MergeConflict[] = [];
  const merged = mergeValue(base, mine, theirs, [], conflicts) as T;
  return { merged, conflicts };
};

/** A stable name for a path, e.g. `dataset[ds-1].access`. */
export const pathKey = (path: PathSegment[]): string =>
  path
    .map((segment, index) =>
      typeof segment === "string"
        ? index === 0
          ? segment
          : `.${segment}`
        : `[${segment.id}]`,
    )
    .join("");

/** The value at a path, or undefined where any part of it is missing. */
export const valueAtPath = (root: unknown, path: PathSegment[]): unknown =>
  path.reduce<unknown>((value, segment) => {
    if (typeof segment === "string")
      return isRecord(value) ? value[segment] : undefined;
    return Array.isArray(value)
      ? (value as unknown[]).find(
          (item) => isRecord(item) && item[segment.idKey] === segment.id,
        )
      : undefined;
  }, root);

/**
 * A copy of `root` with `value` at `path`; `undefined` removes the field or
 * the item. Nothing else changes: other fields, other items and their order
 * stay as they were. An item that isn't there is added at the end.
 */
export const setAtPath = <T>(root: T, path: PathSegment[], value: unknown): T =>
  setIn(root, path, value) as T;

const setIn = (node: unknown, path: PathSegment[], value: unknown): unknown => {
  if (path.length === 0) return value;
  const [segment, ...rest] = path;
  if (typeof segment === "string") {
    const record: Item = isRecord(node) ? { ...node } : {};
    const next = setIn(record[segment], rest, value);
    if (next === undefined) delete record[segment];
    else record[segment] = next;
    return record;
  }
  const list = Array.isArray(node) ? [...(node as unknown[])] : [];
  const at = list.findIndex(
    (item) => isRecord(item) && item[segment.idKey] === segment.id,
  );
  const next = setIn(at >= 0 ? list[at] : undefined, rest, value);
  if (next === undefined) {
    if (at >= 0) list.splice(at, 1);
  } else if (at >= 0) list[at] = next;
  else list.push(next);
  return list;
};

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

const mergeValue = (
  base: unknown,
  mine: unknown,
  theirs: unknown,
  path: PathSegment[],
  conflicts: MergeConflict[],
): unknown => {
  if (sameValue(mine, theirs)) return theirs;
  if (sameValue(mine, base)) return theirs;
  if (sameValue(theirs, base)) return mine;
  // Both sides changed it.
  if (isRecord(mine) && isRecord(theirs))
    return mergeRecords(isRecord(base) ? base : {}, mine, theirs, path, conflicts);
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const before = Array.isArray(base) ? base : [];
    const key = idKeyOf([before, mine, theirs]);
    if (key)
      return mergeById(before as Item[], mine as Item[], theirs as Item[], key, path, conflicts);
  }
  // The same thing changed two ways: the person's value stands for now.
  conflicts.push({ path, base, mine, theirs });
  return mine;
};

const mergeRecords = (
  base: Item,
  mine: Item,
  theirs: Item,
  path: PathSegment[],
  conflicts: MergeConflict[],
): Item => {
  const merged: Item = {};
  const keys = new Set([
    ...Object.keys(theirs),
    ...Object.keys(mine),
    ...Object.keys(base),
  ]);
  keys.forEach((key) => {
    const value = mergeValue(base[key], mine[key], theirs[key], [...path, key], conflicts);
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
  path: PathSegment[],
  conflicts: MergeConflict[],
): Item[] => {
  const itemPath = (id: string): PathSegment[] => [...path, { idKey: key, id }];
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
      merged.push(mergeValue(before, mineItem, item, itemPath(id), conflicts) as Item);
    } else if (!before) {
      merged.push(item); // they added it
    } else if (!sameValue(item, before)) {
      // We deleted it, they edited it: keep their edit until the person
      // decides.
      merged.push(item);
      conflicts.push({ path: itemPath(id), base: before, mine: undefined, theirs: item });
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
    // They deleted it, we edited it: our edit stays until the person decides.
    if (before) conflicts.push({ path: itemPath(id), base: before, mine: item, theirs: undefined });
    const previous = index > 0 ? (mine[index - 1][key] as string) : null;
    const after = previous ? merged.findIndex((m) => m[key] === previous) : -1;
    const at = !previous ? 0 : after >= 0 ? after + 1 : merged.length;
    merged.splice(at, 0, item);
  });
  return merged;
};
