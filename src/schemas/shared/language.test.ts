import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, LanguageCode, LANGUAGE_CODES } from "./enums";
import { toLanguageCode } from "./language";
import { readDraft } from "@/api/dmpsApi";

describe("plan language", () => {
  it("defaults to Thai, in the form's format", () => {
    expect(DEFAULT_LANGUAGE).toBe("th");
    expect(LANGUAGE_CODES).toContain(DEFAULT_LANGUAGE);
    expect(LanguageCode.parse(undefined)).toBe("th");
  });

  it("reads three-letter codes from the server as LANGUAGE_CODES", () => {
    expect(toLanguageCode("eng")).toBe("en");
    expect(toLanguageCode("tha")).toBe("th");
    expect(toLanguageCode("THA")).toBe("th");
    // Both export vocabularies read back: 639-3 (maDMP) and 639-2 (RDA).
    expect(toLanguageCode("cmn")).toBe("zh");
    expect(toLanguageCode("zho")).toBe("zh");
  });

  it("keeps a code it doesn't know rather than guessing another language", () => {
    expect(toLanguageCode("th")).toBe("th");
    expect(toLanguageCode("xyz")).toBe("xyz");
    expect(toLanguageCode("")).toBeUndefined();
  });

  it("converts a plan's language as it's read from the server", () => {
    expect(readDraft({ title: "x", language: "tha" }).language).toBe("th");
    expect(readDraft({ title: "x" }).language).toBeUndefined();
  });
});
