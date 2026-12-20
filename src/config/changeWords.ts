import { messages, translateIn, type MessageKey, type Vars } from "@/i18n";
import {
  NOT_SET,
  humaniseField,
  type FieldChange,
  type PlanList,
} from "@/config/plan-diff";

/**
 * A change in words, in the chosen language (D1).
 *
 * A change's `label` is data: the server works it out too and keeps it with
 * the version, in English, so it is never rewritten. Instead the change is
 * worded again from what it touches (its target, or for a change stored
 * before targets existed, its path). That wording is used only when, in
 * English, it comes out exactly as the stored label; otherwise the stored
 * label is shown as it is. So English always reads as stored, and nothing
 * is worded from a guess.
 */

type Say = (key: MessageKey, vars?: Vars) => string;

const has = (key: string): key is MessageKey =>
  Object.prototype.hasOwnProperty.call(messages, key);

const english: Say = (key, vars) => translateIn("en", key, vars);

const NOUN: Record<PlanList, "output" | "contributor" | "cost"> = {
  dataset: "output",
  contributor: "contributor",
  cost: "cost",
};

/** A field's name; in a list, the list's own name for it when it has one. */
const fieldName = (key: string, list: PlanList | undefined, say: Say) => {
  const inList = `changeField.${list}.${key}`;
  if (list && has(inList)) return say(inList);
  const named = `changeField.${key}`;
  return has(named) ? say(named) : humaniseField(key);
};

const ENTRY = /^(dataset|contributor|cost)\[(\d+)\]\.(\w+)$/;

/**
 * An added or removed entry's name. One with no title or name is stored
 * under a stand-in ("Untitled", "Unnamed"), which reads in the chosen
 * language.
 */
const entryName = (name: string, say: Say) =>
  name === "Untitled"
    ? say("changeWords.untitled")
    : name === "Unnamed"
      ? say("changeWords.unnamed")
      : name;

/** The change in words, or undefined when what it touches doesn't say. */
const worded = (change: FieldChange, say: Say): string | undefined => {
  const target = change.target;
  if (target?.op === "add" || target?.op === "remove") {
    if (!target.list) return undefined;
    const done = target.op === "add" ? "Added" : "Removed";
    return say(`changeWords.${NOUN[target.list]}${done}` as MessageKey, {
      name: entryName(target.op === "add" ? change.to : change.from, say),
    });
  }
  const entry = ENTRY.exec(change.path);
  const list = (target?.list ?? entry?.[1]) as PlanList | undefined;
  const field =
    target?.field ??
    entry?.[3] ??
    (/^\w+$/.test(change.path) ? change.path : undefined);
  if (!field) return undefined;
  if (!list)
    return change.path === field ? fieldName(field, undefined, say) : undefined;
  if (!entry || entry[1] !== list || entry[3] !== field) return undefined;
  return say("changeWords.entryField", {
    entry: say(`changeWords.${NOUN[list]}` as MessageKey, {
      number: Number(entry[2]) + 1,
    }),
    field: fieldName(field, list, say),
  });
};

/** What a change touches, in words: its stored label, in the chosen language. */
export const changeLabel = (change: FieldChange, say: Say): string =>
  worded(change, english) === change.label
    ? (worded(change, say) ?? change.label)
    : change.label;

/** One side of a change: "not set" in the chosen language, a value as it is. */
export const changeSide = (value: string, say: Say): string =>
  value === NOT_SET ? say("changeWords.notSet") : value;

/**
 * Both sides of a change, "from" then "to": "not set" in the chosen
 * language, and an added or removed entry's stand-in name too.
 */
export const changeSides = (
  change: FieldChange,
  say: Say,
): [string, string] => {
  const op = change.target?.op;
  return [
    op === "remove"
      ? entryName(change.from, say)
      : changeSide(change.from, say),
    op === "add" ? entryName(change.to, say) : changeSide(change.to, say),
  ];
};
