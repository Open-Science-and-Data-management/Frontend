import type { Locale, MessageKey, Vars } from "@/i18n";
import { messages, translateIn, valueText } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { ThreadEvent, ThreadTurn } from "@/store/aiThread";
import type { ChatProposal } from "@/store/chatTools";

/**
 * What the AI thread keeps, in words, in the chosen language.
 *
 * The thread keeps its words in English: a refusal's reason goes to the
 * server as it is, and the rest is what the thread has always held. So in
 * English what's kept is what's shown, untouched. In another language it is
 * worded again from what the words were made from (a message's key, a field,
 * a value), kept beside them; with nothing to word it from, it shows as kept.
 * None of this is written back.
 */

type Say = (key: MessageKey, vars?: Vars) => string;

const sayIn =
  (locale: Locale): Say =>
  (key, vars) =>
    translateIn(locale, key, vars);

const named = (key: string): key is MessageKey =>
  Object.prototype.hasOwnProperty.call(messages, key);

/** A field's name where the change lists have none of their own for it. */
const FIELD: Record<string, MessageKey> = {
  "preservation.format": "outputs.format",
  "preservation.doi_requested": "outputs.doi",
  contributor: "group.contributor",
  cost: "group.cost",
  dataset: "group.dataset",
};

/** What a suggestion would change, e.g. "Reef samples: Access". */
export const proposalLabel = (p: ChatProposal, locale: Locale): string => {
  if (locale === "en") return p.label;
  const say = sayIn(locale);
  if (p.kind === "task") return say("proposal.newTask");
  const field = p.datasetField ?? p.path ?? "";
  const key = FIELD[field] ?? `changeField.${field}`;
  if (!named(key)) return p.label;
  if (!p.datasetField) return say(key);
  // Without the output it was made for, there's only the label to go by.
  if (!p.output) return p.label;
  return say("changeWords.entryField", {
    entry:
      p.output.title || say("changeWords.output", { number: p.output.number }),
    field: say(key),
  });
};

/** The fields whose values the form offers in words, and those words. */
const CHOICES: Record<string, string> = {
  access: "enum.access",
  personal_data: "enum.yesNoUnknown",
  sensitive_data: "enum.yesNoUnknown",
  status: "enum.datasetStatus",
};

/**
 * One value of a suggestion's field: `kept`, as the thread words it, for the
 * value itself, `raw`. Only what the app worded (nothing set, yes or no) or a
 * choice of the field's is worded again; the person's own words never are.
 */
const valueWords = (
  p: ChatProposal,
  raw: unknown,
  kept: string,
  locale: Locale,
): string => {
  if (locale === "en") return kept;
  const say = sayIn(locale);
  const unset =
    raw === undefined ||
    raw === null ||
    raw === "" ||
    (Array.isArray(raw) && raw.length === 0);
  if (unset) return kept === "Not set" ? say("changeWords.notSet") : kept;
  if (typeof raw === "boolean")
    return p.path === "ethical_issues_exist"
      ? say(raw ? "ethical.yes" : "ethical.no")
      : say(raw ? "proposal.yes" : "proposal.no");
  const choices = p.datasetField && CHOICES[p.datasetField];
  return choices && typeof raw === "string"
    ? valueText(choices, raw, say)
    : kept;
};

/** What the field held, and what it would hold. */
export const proposalValues = (
  p: ChatProposal,
  locale: Locale,
): { before: string; after: string } =>
  p.kind === "task"
    ? {
        before:
          locale === "en" ? p.before : translateIn(locale, "proposal.none"),
        after: p.after,
      }
    : {
        before: valueWords(p, p.beforeValue, p.before, locale),
        after: valueWords(p, p.value, p.after, locale),
      };

/** Why a suggestion couldn't be applied. */
export const staleWords = (
  p: ChatProposal,
  locale: Locale,
): string | undefined => {
  if (locale === "en" || !p.stale) return p.staleReason;
  const { key, field, now } = p.stale;
  return translateIn(locale, key, {
    ...(field === undefined ? {} : { field }),
    ...(now ? { value: valueWords(p, now.raw, now.shown, locale) } : {}),
  });
};

/** What the AI did, as an entry of the thread. */
export const eventWords = (event: ThreadEvent, locale: Locale): string => {
  const key = `chat.did.${event.action}` as const;
  // A summary the app gave in other words is shown in those.
  return locale !== "en" && event.summary === translateIn("en", key)
    ? translateIn(locale, key)
    : event.summary;
};

/** The direction a field's AI button sent, in words; any other, as typed. */
const directionWords = (
  asked: NonNullable<ThreadTurn["asked"]>,
  say: Say,
): string | undefined => {
  const { action, direction } = asked;
  if (action !== "regenerate_field" || !direction) return direction;
  if (direction === "shorter" || direction === "formal")
    return say(`chat.direction.${direction}`);
  const [, kind, detail] = /^(custom|emphasize): ([^]*)$/.exec(direction) ?? [];
  return kind === "custom" || kind === "emphasize"
    ? say(`chat.direction.${kind}`, { detail })
    : direction;
};

/** A turn's text: what was asked for, or why no reply came. */
export const turnWords = (turn: ThreadTurn, locale: Locale): string => {
  if (locale === "en") return turn.text;
  const say = sayIn(locale);
  if (turn.asked) {
    const direction = directionWords(turn.asked, say);
    return `${say(`chat.did.${turn.asked.action}`)}${direction ? ` (${direction})` : ""}`;
  }
  if (!turn.notice) return turn.text;
  const { key, resetsAt } = turn.notice;
  if (!resetsAt) return say(key);
  return say(key, {
    // A date that can't be read has no Thai form.
    date: Number.isNaN(resetsAt.getTime())
      ? String(resetsAt)
      : formatDate(resetsAt, "system", locale),
  });
};
