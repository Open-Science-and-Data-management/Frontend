/**
 * Shared vocabulary for the AI features. The AI itself runs on the backend
 * (see `aiStream.ts`); this file only holds what the UI needs around it: the
 * shape of a rewrite request, cost estimates shown before a run (the server
 * charges the real cost).
 */

export type RegenerateDirection =
  | { kind: "shorter" | "formal" }
  | { kind: "emphasize" | "custom"; detail: string };

/** A direction in words, for toasts and the AI thread. */
export const describeDirection = (direction: RegenerateDirection): string => {
  switch (direction.kind) {
    case "shorter":
      return "shorter";
    case "formal":
      return "more formal";
    case "emphasize":
      return `emphasising ${direction.detail}`;
    default:
      return direction.detail;
  }
};

/** How much of the submission checklist a drafted plan left open. */
export type Coverage = "low" | "ok";

// ~4 characters per token is the usual rough rule for English prose.
export const tokensIn = (text: string) => Math.ceil(text.length / 4);

// Overheads for the prompt/system scaffolding each call carries, on top of
// the tokens spent on the actual input and output text.
export const PROMPT_OVERHEAD = {
  analyze_proposal: 450,
  regenerate_field: 60,
  chat: 90,
  generate_tasks: 380,
} as const;

/**
 * Pre-flight estimates, so a cost can be shown before the person commits.
 * Estimates only: the server counts and charges what a run really cost.
 */
export const estimateCost = {
  analyzeProposal: (file: File) =>
    PROMPT_OVERHEAD.analyze_proposal + Math.ceil(file.size / 12),
  regenerateField: (currentValue: string) =>
    PROMPT_OVERHEAD.regenerate_field + tokensIn(currentValue) * 2,
  chat: (message: string) => PROMPT_OVERHEAD.chat + tokensIn(message) * 2,
  generateTasks: (outputCount: number) =>
    PROMPT_OVERHEAD.generate_tasks + outputCount * 140,
};

/** Steers offered when drafting tasks again. */
export const TASK_DIRECTIONS = [
  { id: "granular", label: "More granular", hint: "Split each stage in two" },
  {
    id: "broader",
    label: "Fewer, broader",
    hint: "Collect, preserve, share only",
  },
  {
    id: "preservation",
    label: "Focus on preservation",
    hint: "Preserve & share, raised priority",
  },
  {
    id: "sharing",
    label: "Focus on sharing",
    hint: "Publishing steps in detail",
  },
] as const;
