import { beforeEach, describe, expect, it } from "vitest";
import { useLocaleStore } from "@/i18n";

// These read the Thai text the checklist shows by default.
beforeEach(() => useLocaleStore.setState({ locale: "th" }));
import { renderToStaticMarkup } from "react-dom/server";
import type { DccOption } from "@/config/dcc/types";
import { DccOptionCard } from "./DccOptionCard";

const option: DccOption = {
  id: "o1",
  label: { th: "ป้ายตัวเลือก", en: "Label" },
  summary: { th: "สรุปตัวเลือก", en: "Summary" },
  pros: [
    { th: "ข้อดีหนึ่ง", en: "Pro one" },
    { th: "ข้อดีสอง", en: "Pro two" },
  ],
  cons: [
    { th: "ข้อเสียหนึ่ง", en: "Con one" },
    { th: "ข้อเสียสอง", en: "Con two" },
  ],
};

const html = (o: DccOption, extra: { badge?: string } = {}) =>
  renderToStaticMarkup(
    <DccOptionCard
      option={o}
      selected={false}
      multi={false}
      onSelect={() => {}}
      {...extra}
    />,
  );

describe("DccOptionCard", () => {
  it("renders label, summary, every pro and con", () => {
    const out = html(option);
    for (const text of [
      "ป้ายตัวเลือก",
      "สรุปตัวเลือก",
      "ข้อดีหนึ่ง",
      "ข้อดีสอง",
      "ข้อเสียหนึ่ง",
      "ข้อเสียสอง",
    ]) {
      expect(out).toContain(text);
    }
  });

  it('shows the write target line ("→ เขียนลง:") only for options with writes', () => {
    expect(html(option)).not.toContain("→ เขียนลง:");
    const withWrite: DccOption = {
      ...option,
      writes: [{ target: "plan", field: "access", value: "open" }],
    };
    const out = html(withWrite);
    expect(out).toContain("→ เขียนลง:");
    expect(out).toContain("ระดับการเข้าถึง");
  });

  it("renders the badge text when given", () => {
    expect(html(option, { badge: "แผนร่างตรงกับ ตัวเลือก" })).toContain(
      "แผนร่างตรงกับ ตัวเลือก",
    );
    expect(html(option)).not.toContain("แผนร่างตรงกับ");
  });
});
