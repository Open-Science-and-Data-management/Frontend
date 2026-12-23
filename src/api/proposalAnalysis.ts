import { z } from "zod";
import type { Provenance, ProvenanceMap } from "@/api/aiContract";
import { itemById } from "@/config/dcc";
import { itemWrites } from "@/config/dcc/options";
import type { DccOption, DccSuggestion } from "@/config/dcc/types";

export const DCC_CHECKLIST_VERSION = "dcc-v4";

export interface DccAnalysisSource {
  analysis_id: string;
  file_id: string;
  file_sha256?: string;
  analyzed_at: string;
}

export interface DccInDraft {
  item_id: string;
  draft_paths: string[];
  option_id?: string;
}

export interface DccAnalysis {
  source: DccAnalysisSource;
  in_draft: DccInDraft[];
  suggestions: DccSuggestion[];
}

export interface ProposalAnalysis {
  provenance: ProvenanceMap;
  dcc: DccAnalysis | null;
}

const text = z.string().refine((s) => s.trim() !== "");

const provenanceSchema = z.union([
  z.object({ source: z.literal("none") }).strict(),
  z
    .object({
      source: z.literal("proposal"),
      section: z.string().optional(),
      quote: z.string().optional(),
    })
    .strict(),
]);

const analysisSchema = z.object({
  checklist_version: z.literal(DCC_CHECKLIST_VERSION),
  source: z.object({
    analysis_id: text,
    file_id: text,
    file_sha256: z.string().optional(),
    analyzed_at: z.string().datetime({ offset: true }),
  }),
  in_draft: z.array(z.unknown()),
  suggestions: z.array(z.unknown()),
});

const inDraftSchema = z.object({
  item_id: z.string(),
  draft_paths: z.array(z.string()).nonempty(),
  option_id: z.string().optional(),
});

const bilingual = z.object({ th: text, en: text });

const ownOptionSchema = z
  .object({
    id: text,
    label: bilingual,
    summary: bilingual,
    pros: z.array(bilingual),
    cons: z.array(bilingual),
  })
  .strict();

const suggestionSchema = z.object({
  item_id: z.string(),
  recommended_option_id: text,
  quote: text,
  section: text,
  options: z.unknown().optional(),
});

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const readProvenance = (raw: unknown): ProvenanceMap => {
  if (!isRecord(raw)) return {};
  const out: ProvenanceMap = {};
  for (const [path, entry] of Object.entries(raw)) {
    const read = provenanceSchema.safeParse(entry);
    if (read.success) out[path] = read.data as Provenance;
  }
  return out;
};

const quoted = (p: Provenance | undefined) =>
  p?.source === "proposal" &&
  typeof p.quote === "string" &&
  p.quote.trim() !== "";

const readInDraft = (
  raw: unknown,
  provenance: ProvenanceMap,
): DccInDraft | null => {
  const read = inDraftSchema.safeParse(raw);
  if (!read.success) return null;
  const entry = read.data;
  const item = itemById(entry.item_id);
  if (!item) return null;
  if (
    entry.option_id &&
    !(item.options ?? []).some((o) => o.id === entry.option_id)
  )
    return null;
  if (!entry.draft_paths.every((path) => quoted(provenance[path]))) return null;
  return {
    item_id: entry.item_id,
    draft_paths: [...entry.draft_paths],
    ...(entry.option_id ? { option_id: entry.option_id } : {}),
  };
};

const readOwnOptions = (raw: unknown): DccOption[] | undefined => {
  if (raw === undefined) return undefined;
  const read = z.array(ownOptionSchema).nonempty().safeParse(raw);
  return read.success ? (read.data satisfies DccOption[]) : undefined;
};

const readSuggestion = (raw: unknown): DccSuggestion | null => {
  const read = suggestionSchema.safeParse(raw);
  if (!read.success) return null;
  const entry = read.data;
  const item = itemById(entry.item_id);
  if (!item) return null;
  const own = itemWrites(item) ? undefined : readOwnOptions(entry.options);
  const onScreen = own ?? item.options ?? [];
  if (!onScreen.some((o) => o.id === entry.recommended_option_id)) return null;
  return {
    item_id: entry.item_id,
    recommended_option_id: entry.recommended_option_id,
    quote: entry.quote,
    section: entry.section,
    ...(own ? { options: own } : {}),
  };
};

const firstPerItem = <T extends { item_id: string }>(
  list: (T | null)[],
): T[] => {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const entry of list) {
    if (!entry || seen.has(entry.item_id)) continue;
    seen.add(entry.item_id);
    out.push(entry);
  }
  return out;
};

const readDcc = (
  raw: unknown,
  provenance: ProvenanceMap,
): DccAnalysis | null => {
  const read = analysisSchema.safeParse(raw);
  if (!read.success) return null;
  const { source, in_draft, suggestions } = read.data;
  return {
    source: {
      analysis_id: source.analysis_id,
      file_id: source.file_id,
      ...(source.file_sha256 !== undefined
        ? { file_sha256: source.file_sha256 }
        : {}),
      analyzed_at: source.analyzed_at,
    },
    in_draft: firstPerItem(in_draft.map((e) => readInDraft(e, provenance))),
    suggestions: firstPerItem(suggestions.map(readSuggestion)),
  };
};

export const readProposalAnalysis = (done: {
  dcc?: unknown;
  provenance?: unknown;
}): ProposalAnalysis => {
  const raw = isRecord(done) ? done : {};
  const provenance = readProvenance(raw.provenance);
  return { provenance, dcc: readDcc(raw.dcc, provenance) };
};
