import { describe, expect, it } from "vitest";
import { itemById } from "./index";
import { WRITE_ITEM_IDS, itemWrites, optionLabel, optionsFor } from "./options";
import type { DccOption, DccSuggestion } from "./types";

const aiOption = (id: string, th: string): DccOption => ({
  id,
  label: { th, en: `${th} (en)` },
  summary: { th: "s", en: "s" },
  pros: [],
  cons: [],
});

const suggestion = (item_id: string, options: DccOption[]): DccSuggestion => ({
  item_id,
  options,
  recommended_option_id: options[0]?.id,
});

describe("itemWrites", () => {
  it("is true exactly for the six items whose options write to the plan", () => {
    expect([...WRITE_ITEM_IDS].sort()).toEqual(["4.1", "4.2", "4.4", "6.3", "6.4", "7.1"]);
    expect(itemWrites(itemById("7.1")!)).toBe(true);
    expect(itemWrites(itemById("3.1")!)).toBe(false);
  });
});

describe("optionsFor", () => {
  it("uses the registry options when there is no suggestion", () => {
    const item = itemById("3.1")!;
    expect(optionsFor(item)).toBe(item.options);
  });

  it("replaces the registry options with the suggestion's on items without writes", () => {
    const item = itemById("3.1")!;
    const ai = [aiOption("ai-1", "ตัวเลือกจาก AI")];
    expect(optionsFor(item, suggestion("3.1", ai))).toEqual(ai);
  });

  it("keeps the registry options on write items", () => {
    const item = itemById("7.1")!;
    const ai = [aiOption("ai-1", "ตัวเลือกจาก AI")];
    expect(optionsFor(item, suggestion("7.1", ai))).toBe(item.options);
  });

  it("keeps the registry options when the suggestion's list is empty", () => {
    const item = itemById("3.1")!;
    expect(optionsFor(item, suggestion("3.1", []))).toBe(item.options);
  });
});

describe("optionLabel", () => {
  it("resolves an AI option id from the suggestion first", () => {
    const s = { "3.1": suggestion("3.1", [aiOption("ai-1", "ตัวเลือกจาก AI")]) };
    expect(optionLabel("3.1", "ai-1", s)?.th).toBe("ตัวเลือกจาก AI");
  });

  it("prefers the suggestion's option when ids collide with the registry", () => {
    const s = { "3.1": suggestion("3.1", [aiOption("a", "AI a")]) };
    expect(optionLabel("3.1", "a", s)?.th).toBe("AI a");
  });

  it("falls back to the registry", () => {
    const s = { "3.1": suggestion("3.1", [aiOption("ai-1", "x")]) };
    expect(optionLabel("3.1", "a", s)?.th).toBe(itemById("3.1")!.options![0].label.th);
    expect(optionLabel("3.1", "a")?.th).toBe(itemById("3.1")!.options![0].label.th);
  });

  it("ignores suggestion options on write items", () => {
    const s = { "7.1": suggestion("7.1", [aiOption("a", "AI a"), aiOption("z", "AI z")]) };
    expect(optionLabel("7.1", "a", s)?.th).toBe(itemById("7.1")!.options![0].label.th);
    expect(optionLabel("7.1", "z", s)).toBeUndefined();
  });

  it("is undefined for an unknown item or option", () => {
    expect(optionLabel("9.9", "a")).toBeUndefined();
    expect(optionLabel("3.1", "nope")).toBeUndefined();
  });
});
