import * as React from "react";
import { Diamond, AlertTriangle } from "lucide-react";
import type { Provenance } from "@/api/aiContract";
import { useT } from "@/i18n";
import { cn } from "@/utils/cn";

export type Confidence = "grounded" | "guessed";

/** Grounded only when the analysis named the proposal as the source. */
export const confidenceOf = (provenance: Provenance): Confidence =>
  provenance.source === "proposal" ? "grounded" : "guessed";

const sourceText = (provenance: Provenance, say: ReturnType<typeof useT>) => {
  if (provenance.source === "none") return say("confidence.none");
  const where = provenance.section ? ` (${provenance.section})` : "";
  return provenance.quote
    ? say("confidence.fromQuote", { where, quote: provenance.quote })
    : say("confidence.from", { where });
};

interface ConfidenceNoteProps {
  /**
   * Required on purpose: the note says where a value came from, so it's only
   * drawn from what the analysis reported — never assumed per field.
   */
  provenance: Provenance;
  className?: string;
}

export const ConfidenceNote: React.FC<ConfidenceNoteProps> = ({
  provenance,
  className,
}) => {
  const say = useT();
  const grounded = confidenceOf(provenance) === "grounded";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        grounded ? "text-ai" : "text-warn",
        className,
      )}
      title={sourceText(provenance, say)}
    >
      {grounded ? (
        <Diamond className="h-3 w-3 fill-current" />
      ) : (
        <AlertTriangle className="h-3 w-3" />
      )}
      {say(grounded ? "confidence.grounded" : "confidence.guessed")}
    </span>
  );
};
