import { describe, expect, it } from "vitest";
import { messages } from "@/i18n";

/**
 * One Thai word for each of these, on every screen: a research output is
 * "ผลผลิตงานวิจัย", a major change "สำคัญ" and a minor one "เล็กน้อย".
 */
const thai = Object.entries(messages).map(([key, text]) => [key, text.th]);
const using = (word: RegExp) =>
  // What's in braces is a placeholder's name, not a word on screen.
  thai
    .filter(([, th]) => word.test(th.replace(/\{\w+\}/g, "")))
    .map(([key]) => key);

describe("one Thai word for one thing", () => {
  it("a research output", () => {
    expect(using(/ผลลัพธ์การวิจัย|ผลลัพธ์งานวิจัย/)).toEqual([]);
    expect(using(/ผลผลิตงานวิจัย/).length).toBeGreaterThan(0);
  });

  it("major and minor changes", () => {
    expect(using(/\b(major|minor)\b/i)).toEqual([]);
    expect(messages["reviewHistory.edit.major"].th).toBe("สำคัญ");
    expect(messages["reviewHistory.edit.minor"].th).toBe("เล็กน้อย");
  });
});
