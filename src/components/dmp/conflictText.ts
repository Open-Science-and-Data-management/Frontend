import { translate as tr } from "@/i18n";
import { fieldLabel } from "@/config/plan-diff";
import { dayString } from "@/utils/calendarDate";
import { valueAtPath, type PathSegment } from "@/utils/merge3";

/**
 * Words for a clash (F8): where it is, and what each side's value is. A
 * missing value, an empty one and a removed item read differently, since
 * they are different choices.
 */

const LIST_NAME: Record<string, Parameters<typeof tr>[0]> = {
  dataset: "conflict.output",
  contributor: "conflict.contributor",
  cost: "conflict.cost",
  distribution: "conflict.distribution",
};

type Item = Record<string, unknown>;

const isItem = (value: unknown): value is Item =>
  value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);

/** An item's own name: its title, or a person's name, or its id. */
const itemName = (item: unknown, id: string): string => {
  if (!isItem(item)) return id;
  if (typeof item.title === "string" && item.title.trim()) return item.title.trim();
  const person = [item.name, item.surname].filter((p) => typeof p === "string" && p.trim()).join(" ");
  return person || id;
};

/**
 * Where a clash is, for people: "Research output “Survey” › Access".
 * Items are named from whichever copy still has them.
 */
export const conflictLabel = (path: PathSegment[], copies: unknown[]): string => {
  const parts: string[] = [];
  const keys: string[] = [];
  path.forEach((segment, index) => {
    if (typeof segment === "string") {
      keys.push(segment);
      return;
    }
    const list = keys.pop();
    if (keys.length > 0) parts.push(fieldLabel(keys.join(".")));
    keys.length = 0;
    const named = copies
      .map((copy) => valueAtPath(copy, path.slice(0, index + 1)))
      .find((item) => item !== undefined);
    const kind = list && LIST_NAME[list] ? tr(LIST_NAME[list]) : fieldLabel(list ?? "");
    parts.push(`${kind} “${itemName(named, segment.id)}”`);
  });
  if (keys.length > 0) {
    // Nested keys read as one label when there is one (preservation.repository).
    const joined = keys.join(".");
    parts.push(fieldLabel(joined) !== joined ? fieldLabel(joined) : keys.map(fieldLabel).join(" › "));
  }
  return parts.join(" › ");
};

/** A value as it reads in the comparison. */
export const conflictValue = (value: unknown, atItem: boolean): string => {
  if (value === undefined || value === null) return atItem ? tr("conflict.removed") : tr("conflict.notSet");
  if (value === "") return tr("conflict.empty");
  if (typeof value === "boolean") return value ? tr("conflict.yes") : tr("conflict.no");
  if (value instanceof Date) return dayString(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return tr("conflict.notSet");
    return value.map((entry) => (isItem(entry) ? itemName(entry, "") || JSON.stringify(entry) : conflictValue(entry, false))).join(", ");
  }
  if (isItem(value)) {
    const name = itemName(value, "");
    if (name) return name;
    return Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => `${fieldLabel(k)}: ${conflictValue(v, false)}`)
      .join("; ");
  }
  return String(value);
};

/** Whether a path names a whole item (its last part is an id). */
export const isItemPath = (path: PathSegment[]) => typeof path[path.length - 1] !== "string";

