import { beforeEach, describe, expect, it } from "vitest";
import { useLocaleStore } from "@/i18n";

// These read the Thai text the checklist shows by default.
beforeEach(() => useLocaleStore.setState({ locale: "th" }));
import { aiButtonHint } from "./aiHint";

describe("aiButtonHint", () => {
  it("shows the cost when the button is usable", () => {
    expect(aiButtonHint({ cost: 1200, hasTokens: true })).toEqual({
      text: "ปุ่มนี้ใช้ประมาณ 1,200 โทเค็น",
      warn: false,
    });
  });

  it("says the cost is a floor when it is one", () => {
    expect(aiButtonHint({ cost: 1200, hasTokens: true, floor: true }).text).toBe(
      "ปุ่มนี้ใช้ประมาณ 1,200 โทเค็นขึ้นไป",
    );
    expect(aiButtonHint({ cost: 500, hasTokens: false, floor: true }).text).toContain(
      "500 โทเค็นขึ้นไป)",
    );
  });

  it("says why when there are no answers", () => {
    const h = aiButtonHint({ cost: 90, hasTokens: true, needsAnswers: true, hasAnswers: false });
    expect(h.warn).toBe(true);
    expect(h.text).toContain("ตอบอย่างน้อย 1 ข้อ");
  });

  it("says why when tokens are short, with the cost", () => {
    const h = aiButtonHint({ cost: 500, hasTokens: false });
    expect(h.warn).toBe(true);
    expect(h.text).toContain("โทเค็นไม่พอ");
    expect(h.text).toContain("500");
  });

  it("explains a pending plan and a missing target", () => {
    expect(aiButtonHint({ cost: 1, hasTokens: true, editable: false }).text).toContain("รอการพิจารณา");
    expect(aiButtonHint({ cost: 1, hasTokens: true, noTargets: true }).text).toContain("ปรับได้");
  });
});
