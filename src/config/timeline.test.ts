import { format } from "date-fns";
import { afterEach, describe, expect, it } from "vitest";
import { timelineOf } from "@/config/dashboard";

/**
 * Where today falls in a plan's timeline, at its edges: the cases
 * dashboard-rules.test.ts doesn't reach. Dates are stored at midnight UTC
 * (utils/calendarDate.ts); "today" is a local time, as it is in the app.
 */
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const week = (current: number, total: number) => ({
  key: "dashboard.timeline.week",
  vars: { current, total },
});

describe("a plan's timeline, at its edges", () => {
  const begin = day("2026-09-01");
  const end = day("2026-09-10"); // 10 days: a week and three days

  it("counts a part week as a week", () => {
    expect(timelineOf(begin, end, new Date(2026, 8, 1))).toEqual(week(1, 2));
  });

  it("is in week 1 for its first seven days and week 2 from the eighth", () => {
    expect(timelineOf(begin, end, new Date(2026, 8, 7))).toEqual(week(1, 2));
    expect(timelineOf(begin, end, new Date(2026, 8, 8))).toEqual(week(2, 2));
  });

  it("is still running on its last day, and ended the day after", () => {
    expect(timelineOf(begin, end, new Date(2026, 8, 10, 23, 0))).toEqual(
      week(2, 2),
    );
    expect(timelineOf(begin, end, new Date(2026, 8, 11))).toEqual({
      key: "dashboard.timeline.ended",
    });
  });

  it("hasn't started the day before, whatever the hour", () => {
    expect(timelineOf(begin, end, new Date(2026, 7, 31, 23, 0))).toEqual({
      key: "dashboard.timeline.starts",
      date: new Date(2026, 8, 1),
    });
  });

  it("has no timeline without both dates", () => {
    expect(timelineOf(begin, undefined)).toEqual({
      key: "dashboard.timeline.none",
    });
    expect(timelineOf(undefined, undefined)).toEqual({
      key: "dashboard.timeline.none",
    });
  });
});

describe("the start day, west of Greenwich", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  // A day stored at midnight UTC is the evening before in New York: the
  // start day handed to the page must still be the day that was stored.
  it("is the stored calendar day, not the evening before", () => {
    process.env.TZ = "America/New_York";
    const begin = day("2026-09-01");
    // Running west of Greenwich: midnight UTC reads as the day before here.
    expect(begin.getDate()).toBe(31);
    const timeline = timelineOf(
      begin,
      day("2026-12-01"),
      new Date(2026, 7, 20),
    );
    expect(timeline.key).toBe("dashboard.timeline.starts");
    const date = (timeline as { date: Date }).date;
    expect(format(date, "MMM d, yyyy")).toBe("Sep 1, 2026");
  });
});
