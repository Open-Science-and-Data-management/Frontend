import { create } from "zustand";
import type { ProposalAnalysis } from "@/api/proposalAnalysis";
import { onSessionChange } from "@/config/current-user";

interface ProposalAnalysisState {
  byPlan: Record<string, ProposalAnalysis>;
  take: (dmpId: string, analysis: ProposalAnalysis) => void;
  forPlan: (dmpId: string) => ProposalAnalysis | undefined;
  edited: Record<string, string[]>;
  editedPaths: (dmpId: string) => string[];
  retire: (dmpId: string, paths: string[]) => void;
  retireChanged: (dmpId: string, before: unknown, after: unknown) => void;
}

const valueAt = (root: unknown, path: string): unknown => {
  let at: unknown = root;
  for (const part of path.match(/[^.[\]]+/g) ?? []) {
    if (at === null || typeof at !== "object") return undefined;
    at = (at as Record<string, unknown>)[part];
  }
  return at;
};

const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

const datasetIds = (draft: unknown) =>
  (
    (valueAt(draft, "dataset") as { dataset_id?: unknown }[] | undefined) ?? []
  ).map((d) => d?.dataset_id);

export const useProposalAnalysisStore = create<ProposalAnalysisState>()((
  set,
  get,
) => {
  const quotedPaths = (dmpId: string) => {
    const provenance = get().byPlan[dmpId]?.provenance ?? {};
    return Object.keys(provenance).filter(
      (path) => provenance[path].source === "proposal",
    );
  };
  return {
    byPlan: {},
    edited: {},
    take: (dmpId, analysis) =>
      set((state) => ({
        byPlan: { ...state.byPlan, [dmpId]: analysis },
        edited: { ...state.edited, [dmpId]: [] },
      })),
    forPlan: (dmpId) => get().byPlan[dmpId],
    editedPaths: (dmpId) => get().edited[dmpId] ?? [],
    retire: (dmpId, paths) => {
      const quoted = new Set(quotedPaths(dmpId));
      const already = get().editedPaths(dmpId);
      const fresh = paths.filter(
        (path, i) =>
          quoted.has(path) &&
          !already.includes(path) &&
          paths.indexOf(path) === i,
      );
      if (fresh.length === 0) return;
      set((state) => ({
        edited: { ...state.edited, [dmpId]: [...already, ...fresh] },
      }));
    },
    retireChanged: (dmpId, before, after) => {
      const quoted = quotedPaths(dmpId);
      if (quoted.length === 0) return;
      const was = datasetIds(before);
      const now = datasetIds(after);
      const moved = was.some((id, i) => now[i] !== id);
      get().retire(
        dmpId,
        quoted.filter(
          (path) =>
            (moved && path.startsWith("dataset[")) ||
            !same(valueAt(before, path), valueAt(after, path)),
        ),
      );
    },
  };
});

onSessionChange(() =>
  useProposalAnalysisStore.setState({ byPlan: {}, edited: {} }),
);
