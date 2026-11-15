import { ISO_639_1_TO_2 } from "../rda/mapper";
import { ISO_639_1_TO_3 } from "../madmp/vocabularies";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "./enums";

const KNOWN = new Set<string>(LANGUAGE_CODES);

// Three-letter codes back to the two-letter ones the form offers. Both
// directions the app exports in (ISO 639-2 for RDA, 639-3 for maDMP v3.0)
// are read back, plus the 639-2 bibliographic forms some tools still emit.
const FROM_THREE: Record<string, string> = {};
for (const map of [ISO_639_1_TO_3, ISO_639_1_TO_2]) {
  for (const [two, three] of Object.entries(map)) FROM_THREE[three] ??= two;
}

/**
 * A language code in the form's format (ISO 639-1, as LANGUAGE_CODES).
 * Plans drafted elsewhere arrive as "eng" or "tha"; those become "en" and
 * "th". A code with no two-letter equivalent is kept as it came, so nothing
 * is silently changed into a different language.
 */
export const toLanguageCode = (
  code: string | undefined,
): string | undefined => {
  const value = code?.trim().toLowerCase();
  if (!value) return undefined;
  if (KNOWN.has(value)) return value;
  return FROM_THREE[value] ?? code;
};

export { DEFAULT_LANGUAGE };
