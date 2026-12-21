import { ApiError } from "@/api/http";
import { getLocale, messages, translate as tr, type MessageKey } from "@/i18n";
import type { DmpDraft } from "@/types/dmp";

/**
 * Parts of a draft the server refused to store, kept out of autosaves until
 * they're edited.
 *
 * The server checks the whole draft on every save, so one half-filled item
 * (a contributor added but not yet named) would fail every save, including
 * the typing elsewhere. Instead, the part the server points at is held back
 * and the rest is saved. It's recognised by its content, so editing it is
 * what sends it again. The server stays the judge: nothing here guesses what
 * it will accept.
 */
export type Refusals = Map<string, { field: string; message: string }>;

/** A part of the draft, by where it sits and what it holds. */
const signature = (key: string, value: unknown) =>
  `${key}:${JSON.stringify(value)}`;

/** The draft without the parts the server has refused as they stand. */
export const withoutRefused = (
  draft: DmpDraft,
  refused: Refusals,
): DmpDraft => {
  if (refused.size === 0) return draft;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(draft)) {
    if (refused.has(signature(key, value))) continue;
    if (!Array.isArray(value)) {
      out[key] = value;
      continue;
    }
    const kept = value.filter((item) => !refused.has(signature(key, item)));
    // Holding back the only item leaves the list out rather than empty: the
    // server takes a draft with no contributors yet, but refuses an empty
    // list of them.
    if (kept.length > 0 || value.length === 0) out[key] = kept;
  }
  return out as DmpDraft;
};

const PARAM = /^\/draft\/([^/]+)(?:\/(\d+))?(?:\/(.+))?$/;

/**
 * The part of `sent` that a `field_invalid` refusal points at, if it points
 * at one. Anything else (another error, a path outside the draft) is left
 * to fail as it is.
 */
export const refusedPart = (
  sent: DmpDraft,
  err: unknown,
): { key: string; field: string; message: string } | null => {
  if (!(err instanceof ApiError) || err.code !== "field_invalid") return null;
  const match = err.param?.match(PARAM);
  if (!match) return null;
  const [, key, index, rest] = match;
  const value = (sent as Record<string, unknown>)[key];
  if (value === undefined) return null;
  if (index !== undefined) {
    if (!Array.isArray(value) || value[Number(index)] === undefined)
      return null;
    return {
      key: signature(key, value[Number(index)]),
      field: rest?.split("/")[0] ?? key,
      message: err.message,
    };
  }
  return {
    key: signature(key, value),
    field: rest?.split("/")[0] ?? key,
    message: err.message,
  };
};

const ITEM_LABELS: Record<string, MessageKey> = {
  contributor: "group.contributor",
  dataset: "group.dataset",
  cost: "cost.heading",
};

/** Fields whose name isn't among the plan's fields, by where it is. */
const FIELD_LABELS: Record<string, MessageKey> = {
  repository_url: "outputs.repositoryUrl",
  software_version: "outputs.softwareVersion",
};

const has = (key: string): key is MessageKey =>
  Object.prototype.hasOwnProperty.call(messages, key);

/**
 * A field's name: in English the server's own, as words; in Thai its name in
 * the editor (`list` is the list it's in, whose own name for it comes
 * first), or the server's if the app has none.
 */
const words = (field: string, list?: string) => {
  const plain = field.replace(/_/g, " ");
  if (getLocale() === "en") return plain;
  const key = [
    `changeField.${list}.${field}`,
    `changeField.${field}`,
    `field.${field}`,
    `group.${field}`,
  ].find(has);
  if (key) return tr(key);
  return Object.prototype.hasOwnProperty.call(FIELD_LABELS, field)
    ? tr(FIELD_LABELS[field])
    : plain;
};

export interface HeldItem {
  /** "Contributor 2", or a field's name. */
  label: string;
  /** What the server wants changed, in plain words. */
  reason: string;
}

/** The refused parts still in `draft`, as the person would name them. */
export const describeHeld = (
  draft: DmpDraft,
  refused: Refusals,
): HeldItem[] => {
  if (refused.size === 0) return [];
  const held: HeldItem[] = [];
  for (const [key, value] of Object.entries(draft)) {
    const items = Array.isArray(value) ? value : [value];
    items.forEach((item, i) => {
      const hit = refused.get(signature(key, item));
      if (!hit) return;
      const label = Array.isArray(value)
        ? `${ITEM_LABELS[key] ? tr(ITEM_LABELS[key]) : words(key)} ${i + 1}`
        : words(key);
      const reason = tr(
        /at least 1|required/i.test(hit.message)
          ? "save.addField"
          : "save.checkField",
        { field: words(hit.field, key) },
      );
      held.push({ label, reason });
    });
  }
  return held;
};

/** Forgets refusals for parts no longer in the draft. */
export const prune = (draft: DmpDraft, refused: Refusals) => {
  const present = new Set<string>();
  for (const [key, value] of Object.entries(draft))
    for (const item of Array.isArray(value) ? value : [value])
      present.add(signature(key, item));
  for (const key of [...refused.keys()])
    if (!present.has(key)) refused.delete(key);
};
