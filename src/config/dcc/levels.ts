import type { ProposalAnalysis } from "@/api/proposalAnalysis";
import type { DccAnswer, DccItem, DccSuggestion } from "@/config/dcc/types";
import type { DmpDraft } from "@/types/dmp";

export interface DccEvidence {
  path: string;
  quote: string;
  section?: string;
}

export type DccLevel =
  | { kind: "answered" }
  | { kind: "skipped" }
  | { kind: "no-analysis" }
  | { kind: "stale" }
  | { kind: "in-draft"; optionId?: string; evidence: DccEvidence[] }
  | { kind: "suggested"; suggestion: DccSuggestion }
  | {
      kind: "conflict";
      draftOptionId: string;
      evidence: DccEvidence[];
      suggestion: DccSuggestion;
    }
  | { kind: "edited"; optionId?: string; evidence: DccEvidence[] }
  | {
      kind: "draft-differs";
      optionId?: string;
      evidence?: DccEvidence[];
      suggestion?: DccSuggestion;
    }
  | { kind: "decide" };

const evidenceOf = (
  paths: string[],
  analysis: ProposalAnalysis,
): DccEvidence[] =>
  paths.map((path) => {
    const p = analysis.provenance[path];
    const quote = p?.source === "proposal" ? (p.quote ?? "") : "";
    const section = p?.source === "proposal" ? p.section : undefined;
    return { path, quote, ...(section ? { section } : {}) };
  });

export const dccLevelOf = (
  item: DccItem,
  at: {
    answer?: DccAnswer;
    analysis: ProposalAnalysis | undefined;
    edited?: string[];
    draft: Record<string, unknown>;
    proposalFileId: string | undefined;
  },
): DccLevel => {
  if (at.answer?.status === "answered") return { kind: "answered" };
  if (at.answer?.status === "skipped") return { kind: "skipped" };
  const dcc = at.analysis?.dcc;
  if (!at.analysis || !dcc) return { kind: "no-analysis" };
  if (dcc.source.file_id !== at.proposalFileId) return { kind: "stale" };

  const entry = dcc.in_draft.find((e) => e.item_id === item.id);
  const suggestion = dcc.suggestions.find((s) => s.item_id === item.id);
  const draft = at.draft as DmpDraft;

  if (entry) {
    const evidence = evidenceOf(entry.draft_paths, at.analysis);
    const option = entry.option_id
      ? (item.options ?? []).find((o) => o.id === entry.option_id)
      : undefined;
    const optionId =
      entry.option_id !== undefined ? { optionId: entry.option_id } : {};
    if (option?.matches && !option.matches(draft))
      return {
        kind: "draft-differs",
        ...optionId,
        evidence,
        ...(suggestion ? { suggestion } : {}),
      };
    const edited = new Set(at.edited ?? []);
    if (entry.draft_paths.some((path) => edited.has(path)))
      return { kind: "edited", ...optionId, evidence };
    if (
      suggestion &&
      entry.option_id !== undefined &&
      suggestion.recommended_option_id !== entry.option_id
    )
      return {
        kind: "conflict",
        draftOptionId: entry.option_id,
        evidence,
        suggestion,
      };
    return { kind: "in-draft", ...optionId, evidence };
  }

  if (suggestion) {
    const registry = item.options ?? [];
    const recommended = registry.find(
      (o) => o.id === suggestion.recommended_option_id,
    );
    const contradicted =
      !!recommended?.matches &&
      !recommended.matches(draft) &&
      registry.some(
        (o) => o.id !== recommended.id && !!o.matches && o.matches(draft),
      );
    if (contradicted) return { kind: "draft-differs", suggestion };
    return { kind: "suggested", suggestion };
  }
  return { kind: "decide" };
};
