import type { DmpDraft } from "@/types/dmp";
import { getLocale } from "@/i18n";

export type Bilingual = { th: string; en: string };

/** Display text in the chosen language (the app re-renders when it changes). */
export const t = (text: Bilingual): string => text[getLocale()];

export type DccWrite =
  | { target: "plan"; field: string; value: unknown }
  | { target: "dataset"; field: string; value: unknown };

export type DccOption = {
  id: string;
  label: Bilingual;
  summary: Bilingual;
  pros: Bilingual[];
  cons: Bilingual[];
  writes?: DccWrite[];
  matches?: (draft: DmpDraft) => boolean;
};

export type DccItem = {
  id: string;
  section: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  prompt: Bilingual;
  hint?: Bilingual;
  kind: "choice" | "multi" | "confirm";
  options?: DccOption[];
  confirmFields?: string[];
  action?: "go-to-costs";
};

export type DccAnswer = {
  item_id: string;
  status: "answered" | "skipped";
  option_ids: string[];
  other_text?: string;
  dataset_ids?: string[];
  answered_by: string;
  answered_at: string;
};

export type DccSuggestion = {
  item_id: string;
  options?: DccOption[];
  recommended_option_id?: string;
  quote?: string;
  section?: string;
};
