import { beforeEach, describe, expect, it } from "vitest";
import { messageGroups, messages } from "./messages";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  getLocale,
  translate,
  useLocaleStore,
} from "./index";
import { t } from "@/config/dcc/types";

beforeEach(() => {
  localStorage.clear();
  useLocaleStore.setState({ locale: DEFAULT_LOCALE });
});

describe("the chosen language", () => {
  it("is Thai until someone picks another", () => {
    expect(DEFAULT_LOCALE).toBe("th");
    expect(getLocale()).toBe("th");
  });

  it("is remembered in the browser", () => {
    useLocaleStore.getState().setLocale("en");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toContain('"en"');
  });

  it("sets the page's lang attribute", () => {
    useLocaleStore.getState().setLocale("en");
    expect(document.documentElement.lang).toBe("en");
    useLocaleStore.getState().setLocale("th");
    expect(document.documentElement.lang).toBe("th");
  });
});

describe("translate", () => {
  it("reads the message in the chosen language", () => {
    expect(translate("nav.signOut")).toBe(messages["nav.signOut"].th);
    useLocaleStore.getState().setLocale("en");
    expect(translate("nav.signOut")).toBe(messages["nav.signOut"].en);
  });

  it("fills in {placeholders}", () => {
    useLocaleStore.getState().setLocale("en");
    expect(translate("nav.account", { name: "Aran", role: "Researcher" })).toBe(
      "Account: Aran, Researcher",
    );
  });
});

describe("every message", () => {
  it("has a key no other part of the app uses", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const [group, table] of Object.entries(messageGroups))
      for (const key of Object.keys(table)) {
        if (seen.has(key)) clashes.push(`${key} (${seen.get(key)}, ${group})`);
        seen.set(key, group);
      }
    expect(clashes).toEqual([]);
  });

  it("has both a Thai and an English text", () => {
    const empty = Object.entries(messages)
      .filter(([, m]) => !m.th.trim() || !m.en.trim())
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it("uses the same {placeholders} in both languages", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    const mismatched = Object.entries(messages)
      .filter(([, m]) => vars(m.th) !== vars(m.en))
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });
});

describe("the DCC checklist's bilingual text", () => {
  it("follows the chosen language", () => {
    const text = { th: "ไทย", en: "English" };
    expect(t(text)).toBe("ไทย");
    useLocaleStore.getState().setLocale("en");
    expect(t(text)).toBe("English");
  });
});
