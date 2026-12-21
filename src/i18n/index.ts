import React from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { storageKey } from "@/store/persist";
import { messages, type MessageKey } from "./messages";

export type { MessageKey } from "./messages";
export { messages } from "./messages";

export type Locale = "th" | "en";

/** Researchers here are mostly Thai, so the app starts in Thai. */
export const DEFAULT_LOCALE: Locale = "th";
export const LOCALE_STORAGE_KEY = storageKey("locale");

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const applyToDocument = (locale: Locale) => {
  if (typeof document !== "undefined") document.documentElement.lang = locale;
};

/**
 * The chosen language, remembered in this browser. Remembering it on the
 * account needs a backend field (proposed, not built yet).
 */
export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      setLocale: (locale) => {
        applyToDocument(locale);
        set({ locale });
      },
    }),
    {
      name: LOCALE_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) =>
        applyToDocument(state?.locale ?? DEFAULT_LOCALE),
    },
  ),
);

/** The language now, for code outside React (stores, toasts, helpers). */
export const getLocale = (): Locale => useLocaleStore.getState().locale;

export type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars
    ? text.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in vars ? String(vars[name]) : match,
      )
    : text;

/** A message in the chosen language, with {placeholders} filled in. */
export const translate = (key: MessageKey, vars?: Vars): string =>
  fill(messages[key][getLocale()], vars);

/** A message in a given language, whatever language is chosen. */
export const translateIn = (
  locale: Locale,
  key: MessageKey,
  vars?: Vars,
): string => fill(messages[key][locale], vars);

/**
 * Text to show that is put into words only when it's shown: a message key
 * with its values, so it reads in whatever language is chosen by then.
 */
export interface MessageDescriptor {
  key: MessageKey;
  vars?: Vars;
}

/** Text as it is (a string), or a message to put into words when shown. */
export type Message = string | MessageDescriptor;

/**
 * A message's words: a string as it is, a descriptor through `t` (from
 * `useT`, so the component follows the language). A key the app doesn't
 * have shows as the key, rather than breaking whatever shows it.
 */
export const messageText = (
  message: Message,
  t: (key: MessageKey, vars?: Vars) => string,
): string =>
  typeof message === "string"
    ? message
    : message.key in messages
      ? t(message.key, message.vars)
      : message.key;

/**
 * A stored value ("active", "committee") in words, by the message named
 * `prefix.value`. One the app has no words for, or none at all, shows as it
 * is rather than breaking whatever shows it.
 */
export const valueText = (
  prefix: string,
  value: string | undefined,
  t: (key: MessageKey) => string,
): string => {
  const key = `${prefix}.${value}`;
  return Object.prototype.hasOwnProperty.call(messages, key)
    ? t(key as MessageKey)
    : (value ?? "");
};

/** The chosen language, re-rendering the component when it changes. */
export const useLocale = (): Locale => useLocaleStore((s) => s.locale);

/**
 * `translate` for components: subscribing to the language means the
 * component re-renders in the new language when it changes.
 */
export const useT = () => {
  const locale = useLocale();
  return React.useCallback(
    (key: MessageKey, vars?: Vars) => fill(messages[key][locale], vars),
    [locale],
  );
};
