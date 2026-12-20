/** Why `analyzeProposal` stopped before it had a plan to show. */
export type AnalyzeProposalFailure = "not_saved" | "closed" | "no_plan";

/**
 * `analyzeProposal` stopping on its own account, not the server's or the
 * AI's: the save before a redraft failed (`not_saved`, which the save has
 * already told the person about), the plan was closed meanwhile
 * (`closed`), or the run named no plan (`no_plan`). Trying again as it is
 * can't help, so none of them offers it.
 */
export class AnalyzeProposalError extends Error {
  readonly code: AnalyzeProposalFailure;

  constructor(code: AnalyzeProposalFailure, message: string) {
    super(message);
    this.name = "AnalyzeProposalError";
    this.code = code;
  }
}

/**
 * Failures that a "Try again" must not answer, whatever kind they are: a
 * step after the AI already ran (fetching the plan it made, re-applying the
 * DCC answers), where trying again would run the AI, and spend, again.
 * The error object itself is marked, so it has to reach `reportAiError`
 * as it was thrown: never wrapped or copied on the way.
 */
const unsafe = new WeakSet<object>();

/** Marks `err` unsafe to retry, and hands it back unchanged. */
export const markRetryUnsafe = <T>(err: T): T => {
  if (typeof err === "object" && err !== null) unsafe.add(err);
  return err;
};

export const isRetryUnsafe = (err: unknown): boolean =>
  typeof err === "object" && err !== null && unsafe.has(err);
