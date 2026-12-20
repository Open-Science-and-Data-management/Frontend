import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One formatter for dates (E): no part of the app writes a date or a
 * relative time itself; each goes through src/i18n/dates.ts, so every date
 * follows the chosen language. Working out days between dates is fine
 * (differenceInCalendarDays and the like): that's arithmetic, not words.
 *
 * Two places are left as they are, on purpose:
 * - store/chatTools.ts: the date is data handed to the AI, not shown.
 * - store/aiErrors.ts: a message still wholly in English (deferred A); its
 *   test reads it with toLocaleDateString.
 */
const ALLOWED = new Set([
  "src/i18n/dates.ts",
  "src/store/chatTools.ts",
  "src/store/aiErrors.ts",
]);
const WORDING = [
  /import\s*\{[^}]*\b(format|formatDistanceToNow|formatDistance|formatRelative|formatDistanceStrict)\b[^}]*\}\s*from\s*"date-fns"/,
  /\.toLocaleDateString\(/,
  /\.toLocaleTimeString\(/,
  /new Intl\.DateTimeFormat\(/,
];

const sources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name.startsWith("__") ? [] : sources(full);
    return /\.(ts|tsx)$/.test(entry.name) &&
      !/\.test\.(ts|tsx)$/.test(entry.name)
      ? [full]
      : [];
  });

describe("dates are written in one place", () => {
  it("no other source file words a date or a time", () => {
    const root = process.cwd();
    const offenders = sources(path.join(root, "src"))
      .map((file) => path.relative(root, file).split(path.sep).join("/"))
      .filter((file) => !ALLOWED.has(file))
      .filter((file) => {
        const text = fs.readFileSync(path.join(root, file), "utf8");
        return WORDING.some((pattern) => pattern.test(text));
      });
    expect(offenders).toEqual([]);
  });

  it("each file left out still words a date: no exception outlives its reason", () => {
    const root = process.cwd();
    const stale = [...ALLOWED].filter((file) => {
      const text = fs.readFileSync(path.join(root, file), "utf8");
      return !WORDING.some((pattern) => pattern.test(text));
    });
    expect(stale).toEqual([]);
  });

  it("the guard sees what it looks for", () => {
    expect(WORDING[0].test('import { format } from "date-fns";')).toBe(true);
    expect(
      WORDING[0].test(
        'import { differenceInCalendarDays, formatDistanceToNow } from "date-fns";',
      ),
    ).toBe(true);
    expect(
      WORDING[0].test('import { differenceInCalendarDays } from "date-fns";'),
    ).toBe(false);
    expect(WORDING[1].test("d.toLocaleDateString()")).toBe(true);
  });
});
