import { format, formatDistanceToNow } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLocaleStore } from "@/i18n";

/**
 * Dates in words (E), one formatter for the whole app:
 * - English reads exactly as before, each style its old pattern, Gregorian
 *   years (ค.ศ.).
 * - Thai reads the Thai way, Buddhist Era years (พ.ศ.).
 * - Times relative to now ("9 days ago") are worded in the chosen language.
 */
const dates = () => import("@/i18n/dates");
const NOW = new Date(2026, 2, 10, 12, 0);
const tuesday = new Date(2026, 2, 10, 9, 0);
const thursday = new Date(2026, 2, 12, 9, 0);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  useLocaleStore.setState({ locale: "en" });
  vi.useRealTimers();
});

describe("in English, each style as its old pattern", () => {
  const cases = [
    ["date", "PP", "Mar 10, 2026"],
    ["dayMonthYear", "d MMM yyyy", "10 Mar 2026"],
    ["monthDay", "MMM d", "Mar 10"],
    ["dayMonth", "d MMM", "10 Mar"],
    ["weekdayLong", "EEEE, MMMM d", "Tuesday, March 10"],
    ["weekdayShort", "EEE, MMM d", "Tue, Mar 10"],
  ] as const;
  for (const [style, pattern, english] of cases)
    it(`${style}: "${english}"`, async () => {
      const { formatDate } = await dates();
      expect(formatDate(tuesday, style, "en")).toBe(english);
      expect(formatDate(tuesday, style, "en")).toBe(format(tuesday, pattern));
    });

  it("system: as the browser writes a date, as before", async () => {
    const { formatDate } = await dates();
    expect(formatDate(tuesday, "system", "en")).toBe(
      tuesday.toLocaleDateString(),
    );
  });
});

describe("in Thai, the Thai way, Buddhist Era years", () => {
  const cases = [
    ["date", "10 มี.ค. 2569"],
    ["dayMonthYear", "10 มี.ค. 2569"],
    ["monthDay", "10 มี.ค."],
    ["dayMonth", "10 มี.ค."],
    ["weekdayLong", "วันอังคารที่ 10 มีนาคม"],
    ["system", "10 มี.ค. 2569"],
  ] as const;
  for (const [style, thai] of cases)
    it(`${style}: "${thai}"`, async () => {
      const { formatDate } = await dates();
      expect(formatDate(tuesday, style, "th")).toBe(thai);
    });

  it("weekdayShort: the short weekday, day and month", async () => {
    const { formatDate } = await dates();
    expect(formatDate(thursday, "weekdayShort", "th")).toBe(
      new Intl.DateTimeFormat("th-TH", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(thursday),
    );
    expect(formatDate(thursday, "weekdayShort", "th")).toMatch(/12 มี\.ค\./);
  });

  it("a year is the Buddhist Era year: 543 more", async () => {
    const { formatDate } = await dates();
    expect(formatDate(new Date(2027, 0, 1), "date", "th")).toBe("1 ม.ค. 2570");
    expect(formatDate(new Date(2027, 0, 1), "date", "en")).toBe("Jan 1, 2027");
  });
});

describe("times relative to now", () => {
  const nineDays = new Date(2026, 2, 1, 12, 0);
  const aMonth = new Date(2026, 1, 3, 12, 0);

  it("ago: as before in English, in Thai the Thai way", async () => {
    const { formatAgo } = await dates();
    expect(formatAgo(nineDays, "en")).toBe("9 days ago");
    expect(formatAgo(aMonth, "en")).toBe(
      formatDistanceToNow(aMonth, { addSuffix: true }),
    );
    expect(formatAgo(nineDays, "th")).toBe("9 วันที่ผ่านมา");
    expect(formatAgo(aMonth, "th")).toBe("ประมาณ 1 เดือนที่ผ่านมา");
  });

  it("since: how long, without 'ago'", async () => {
    const { formatSince } = await dates();
    expect(formatSince(nineDays, "en")).toBe("9 days");
    expect(formatSince(nineDays, "th")).toBe("9 วัน");
  });
});

describe("the chosen language", () => {
  it("is used when none is named", async () => {
    const { formatDate, formatAgo } = await dates();
    expect(formatDate(tuesday, "date")).toBe("Mar 10, 2026");
    useLocaleStore.setState({ locale: "th" });
    expect(formatDate(tuesday, "date")).toBe("10 มี.ค. 2569");
    expect(formatAgo(new Date(2026, 2, 1, 12, 0))).toBe("9 วันที่ผ่านมา");
  });
});
