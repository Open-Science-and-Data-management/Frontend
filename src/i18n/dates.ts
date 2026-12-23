import React from "react";
import { format, formatDistanceToNow } from "date-fns";
import { th } from "date-fns/locale";
import { getLocale, useLocale, type Locale } from "@/i18n";

/**
 * Dates in words, for the whole app (E): nothing else writes a date or a
 * time relative to now (datesEverywhere.test.ts holds every file to it).
 *
 * - English reads exactly as it did: each style is the date-fns pattern its
 *   screens used, with Gregorian years (ค.ศ.); `system` is the browser's own
 *   short date, as before.
 * - Thai reads the Thai way, with Buddhist Era years (พ.ศ.): the `th-TH`
 *   calendar.
 * - A time relative to now ("9 days ago") is worded in the chosen language.
 */
export type DateStyle =
  /** "Mar 10, 2026" · "10 มี.ค. 2569" */
  | "date"
  /** "10 Mar 2026" · "10 มี.ค. 2569" */
  | "dayMonthYear"
  | "dayMonthYearTime"
  /** "Mar 10" · "10 มี.ค." */
  | "monthDay"
  /** "10 Mar" · "10 มี.ค." */
  | "dayMonth"
  /** "Tuesday, March 10" · "วันอังคารที่ 10 มีนาคม" */
  | "weekdayLong"
  /** "Tue, Mar 10" · "อ. 10 มี.ค." */
  | "weekdayShort"
  /** The browser's short date ("3/10/2026") · "10 มี.ค. 2569" */
  | "system";

const ENGLISH: Record<Exclude<DateStyle, "system">, string> = {
  date: "PP",
  dayMonthYear: "d MMM yyyy",
  dayMonthYearTime: "d MMM yyyy, HH:mm",
  monthDay: "MMM d",
  dayMonth: "d MMM",
  weekdayLong: "EEEE, MMMM d",
  weekdayShort: "EEE, MMM d",
};

const dayMonthYear: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};
const dayMonth: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };

const THAI_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  date: dayMonthYear,
  dayMonthYear,
  dayMonthYearTime: {
    ...dayMonthYear,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  },
  monthDay: dayMonth,
  dayMonth,
  weekdayLong: { weekday: "long", day: "numeric", month: "long" },
  weekdayShort: { weekday: "short", day: "numeric", month: "short" },
  system: dayMonthYear,
};

const thai = new Map<DateStyle, Intl.DateTimeFormat>();
const thaiFormat = (style: DateStyle) => {
  let formatter = thai.get(style);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("th-TH", THAI_OPTIONS[style]);
    thai.set(style, formatter);
  }
  return formatter;
};

/** A date in words, in `locale` (the chosen language when not named). */
export const formatDate = (
  date: Date,
  style: DateStyle,
  locale: Locale = getLocale(),
): string =>
  locale === "th"
    ? thaiFormat(style).format(date)
    : style === "system"
      ? date.toLocaleDateString()
      : format(date, ENGLISH[style]);

/** How long ago: "9 days ago" · "9 วันที่ผ่านมา". */
export const formatAgo = (date: Date, locale: Locale = getLocale()): string =>
  formatDistanceToNow(date, {
    addSuffix: true,
    ...(locale === "th" ? { locale: th } : {}),
  });

/** How long since, without "ago": "9 days" · "9 วัน". */
export const formatSince = (date: Date, locale: Locale = getLocale()): string =>
  formatDistanceToNow(date, locale === "th" ? { locale: th } : {});

/** The three, in the chosen language; the component follows it as it changes. */
export const useDates = () => {
  const locale = useLocale();
  return React.useMemo(
    () => ({
      date: (date: Date, style: DateStyle) => formatDate(date, style, locale),
      ago: (date: Date) => formatAgo(date, locale),
      since: (date: Date) => formatSince(date, locale),
    }),
    [locale],
  );
};
