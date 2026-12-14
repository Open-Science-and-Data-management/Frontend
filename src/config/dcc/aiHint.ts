import { translate as tr } from "@/i18n";
/**
 * The line shown under one AI button: its token cost, and when the button is
 * off, why. The first applicable reason wins.
 */
export const aiButtonHint = (input: {
  cost: number;
  hasTokens: boolean;
  /** The cost is a lower bound: the real call can use more. */
  floor?: boolean;
  /** Needs at least one answer to work from. */
  needsAnswers?: boolean;
  hasAnswers?: boolean;
  /** The adjust button needs fields it may rewrite. */
  noTargets?: boolean;
  editable?: boolean;
}): { text: string; warn: boolean } => {
  if (input.editable === false)
    return { text: tr("dcc.hint.pending"), warn: true };
  if (input.needsAnswers && !input.hasAnswers)
    return { text: tr("dcc.hint.needAnswers"), warn: true };
  if (input.noTargets)
    return { text: tr("dcc.hint.noTargets"), warn: true };
  const cost = tr(input.floor ? "dcc.hint.tokensFloor" : "dcc.hint.tokens", {
    cost: input.cost.toLocaleString(),
  });
  if (!input.hasTokens)
    return {
      text: tr("dcc.hint.noTokens", { cost }),
      warn: true,
    };
  return { text: tr("dcc.hint.cost", { cost }), warn: false };
};
