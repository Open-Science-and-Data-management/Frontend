import type { DccAnswer, DccItem } from "@/config/dcc/types";

type Obj = Record<string, unknown>;

const readPath = (node: unknown, field: string): unknown => {
  let cur = node;
  for (const key of field.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Obj)[key];
  }
  return cur;
};

/** The value the draft holds now for a write's field, first dataset for dataset fields. */
export const currentValue = (
  draft: Obj,
  target: "plan" | "dataset",
  field: string,
): unknown => {
  if (target === "plan") return draft[field];
  const first = ((draft.dataset as Obj[] | undefined) ?? [])[0];
  if (!first) return undefined;
  if (field === "distribution.license") {
    return ((first.distribution as Obj[] | undefined) ?? [])[0]?.license;
  }
  return readPath(first, field);
};

/** Editor section, and input id when there is one, for a plan field. */
const PLAN_FIELD_SECTION: Record<string, string> = {
  ethical_issues_exist: "ethical",
};

export type StillSetLine = {
  target: "plan" | "dataset";
  field: string;
  value: unknown;
  /** Where the editor shows this field. */
  section: string;
  /** Input to bring into view, when the editor has one id for it. */
  fieldId?: string;
};

const isEmpty = (v: unknown): boolean =>
  v == null || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * Fields an item writes whose draft value the current answer doesn't account
 * for: no answer, a skip, an "other" answer, or options that don't write the
 * field. The draft owns these values, so the card says what it still holds.
 * Fields the draft leaves empty are left out.
 */
export const stillSet = (
  item: DccItem,
  answer: DccAnswer | undefined,
  draft: Obj,
): StillSetLine[] => {
  const options = item.options ?? [];
  const chosen =
    answer?.status === "answered" && !answer.other_text ? answer.option_ids : [];
  const accounted = new Set(
    options
      .filter((o) => chosen.includes(o.id))
      .flatMap((o) => o.writes ?? [])
      .map((w) => `${w.target}:${w.field}`),
  );
  const seen = new Set<string>();
  const out: StillSetLine[] = [];
  for (const w of options.flatMap((o) => o.writes ?? [])) {
    const key = `${w.target}:${w.field}`;
    if (seen.has(key) || accounted.has(key)) continue;
    seen.add(key);
    const value = currentValue(draft, w.target, w.field);
    if (isEmpty(value)) continue;
    out.push(
      w.target === "dataset"
        ? { target: "dataset", field: w.field, value, section: "dataset" }
        : {
            target: "plan",
            field: w.field,
            value,
            section: PLAN_FIELD_SECTION[w.field] ?? "general",
            fieldId: w.field,
          },
    );
  }
  return out;
};
