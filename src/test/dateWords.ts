/**
 * Dates in words, for the localization tests (E): what an English date or
 * time looks like ("Mar 10, 2026", "Tue, Mar 10", "9 days ago") and what a
 * Thai one does ("10 มี.ค. 2569", "9 วันที่ผ่านมา"). The Thai checks strip
 * month names before looking for English, so on their own they can't tell
 * an English date from a Thai one; these can.
 */
const MONTH = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
const ENGLISH_DATE = new RegExp(
  [
    // "Mar 10", "Mar 10, 2026", "March 10", "10 Mar", "10 Mar 2026"
    `\\b(${MONTH})[a-z]* \\d{1,2}\\b`,
    `\\b\\d{1,2} (${MONTH})[a-z]*\\b`,
    // "Tuesday, March 10", "Tue, Mar 10"
    `\\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*, `,
    // "9 days ago", "about 1 month", "less than a minute" (as date-fns
    // says them; "a second submission" is not a time)
    `\\b(\\d+|about \\d+|over \\d+|almost \\d+|less than an?) (second|minute|hour|day|week|month|year)s?\\b`,
  ].join("|"),
);
const THAI_MONTH =
  "ม\\.ค\\.|ก\\.พ\\.|มี\\.ค\\.|เม\\.ย\\.|พ\\.ค\\.|มิ\\.ย\\.|ก\\.ค\\.|ส\\.ค\\.|ก\\.ย\\.|ต\\.ค\\.|พ\\.ย\\.|ธ\\.ค\\.|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม";
const THAI_DATE = new RegExp(
  [
    `\\d{1,2} (${THAI_MONTH})`,
    `(\\d+|ประมาณ \\d+|มากกว่า \\d+|เกือบ \\d+|น้อยกว่า ?\\d*) ?(วินาที|นาที|ชั่วโมง|วัน|สัปดาห์|เดือน|ปี)`,
  ].join("|"),
);

/** The entries that word a date or time in English. */
export const englishDates = (entries: string[]) =>
  entries.filter((entry) => ENGLISH_DATE.test(entry));

/** The entries that word a date or time the Thai way. */
export const thaiDates = (entries: string[]) =>
  entries.filter((entry) => THAI_DATE.test(entry));

/** A Gregorian year (2026) where a Buddhist Era one (2569) belongs. */
export const gregorianYears = (entries: string[]) =>
  entries.filter((entry) => /\b20\d\d\b/.test(entry));
