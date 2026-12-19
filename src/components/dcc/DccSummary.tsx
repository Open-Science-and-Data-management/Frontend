import React from "react";
import { translate as tr } from "@/i18n";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { DCC_CHECKLIST, DCC_SECTIONS } from "@/config/dcc";
import { optionLabel } from "@/config/dcc/options";
import { answeredCount, sectionStatus } from "@/config/dcc/progress";
import { t, type DccAnswer, type DccSuggestion } from "@/config/dcc/types";
import type { DccMode } from "@/api/dccApi";
import { useDccStore } from "@/store/dccStore";
import { planPath } from "@/routes/planRoutes";

type Props = { dmpId: string; variant: "rail" | "review" | "committee" };
type LoadStatus = "idle" | "loading" | "ready" | "error";

const chosenText = (
  answer: DccAnswer,
  suggestions: Record<string, DccSuggestion>,
): string => {
  const labels = answer.option_ids
    .map((id) => optionLabel(answer.item_id, id, suggestions))
    .filter((label) => label !== undefined)
    .map(t);
  if (answer.other_text) labels.push(answer.other_text);
  return labels.join(", ");
};

type ViewProps = {
  /** The plan these answers belong to: its checklist is a link away. */
  dmpId: string;
  variant: Props["variant"];
  mode: DccMode | null;
  status: LoadStatus;
  /** Answers of this plan, empty until the store holds them. */
  answers: Record<string, DccAnswer>;
  /** AI suggestions of this plan, used to name AI-suggested options. */
  suggestions: Record<string, DccSuggestion>;
  loaded: boolean;
  onRetry: () => void;
};

/**
 * Summary of the DCC checklist for the open plan. Never blocks submission.
 * The committee variant lists only answered or skipped items; the count of
 * unanswered items is shown per section instead of listing them.
 */
export const DccSummary: React.FC<Props> = ({ dmpId, variant }) => {
  const storeDmpId = useDccStore((s) => s.dmpId);
  const status = useDccStore((s) => s.status);
  const mode = useDccStore((s) => s.mode);
  const answers = useDccStore((s) => s.answers);
  const suggestions = useDccStore((s) => s.suggestions);

  React.useEffect(() => {
    if (storeDmpId !== dmpId || status === "idle") {
      void useDccStore.getState().load(dmpId);
    }
  }, [dmpId, storeDmpId, status]);

  // Never show another plan's answers while this one loads.
  const loaded = storeDmpId === dmpId;
  return (
    <DccSummaryView
      dmpId={dmpId}
      variant={variant}
      mode={mode}
      status={status}
      answers={loaded ? answers : {}}
      suggestions={loaded && mode === "server" ? suggestions : {}}
      loaded={loaded}
      onRetry={() => void useDccStore.getState().load(dmpId)}
    />
  );
};

export const DccSummaryView: React.FC<ViewProps> = ({
  dmpId,
  variant,
  mode,
  status,
  answers: mine,
  suggestions,
  loaded,
  onRetry,
}) => {
  const ready = loaded && status === "ready";

  if (variant !== "committee") {
    return (
      <div className="space-y-1 rounded-lg border bg-card p-4 text-sm">
        <p className="font-medium">
          {tr("dccSummary.count", {
            count: ready ? answeredCount(mine) : "…",
            total: DCC_CHECKLIST.length,
          })}
        </p>
        <Link
          to={planPath(dmpId, "dcc")}
          className="text-xs text-primary underline-offset-2 hover:underline"
        >
          {tr("dccSummary.open")}
        </Link>
      </div>
    );
  }

  if (loaded && status === "error") {
    return (
      <section className="space-y-2 rounded-lg border border-destructive/40 bg-card p-4">
        <h2 className="text-sm font-semibold">{tr("dccSummary.heading")}</h2>
        <p className="text-xs">{tr("dccSummary.loadFailed")}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {tr("dccSummary.retry")}
        </Button>
      </section>
    );
  }

  if (!ready) {
    return (
      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">{tr("dccSummary.heading")}</h2>
        <p className="text-xs text-muted-foreground">{tr("dccSummary.loading")}</p>
      </section>
    );
  }

  if (mode !== "server") {
    return (
      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">{tr("dccSummary.heading")}</h2>
        <p className="text-xs text-muted-foreground">
          {tr("dccSummary.notOnServer")}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-sm font-semibold">{tr("dccSummary.heading")}</h2>
      {DCC_SECTIONS.map(({ section, title }) => {
        const items = DCC_CHECKLIST.filter((i) => i.section === section);
        const given = items.filter((i) => mine[i.id]);
        const unanswered = items.length - given.length;
        return (
          <div key={section} className="space-y-1">
            <h3 className="text-xs font-semibold">{t(title)}</h3>
            {sectionStatus(mine, section) === "empty" ? (
              <p className="text-xs text-muted-foreground">
                {tr("dccSummary.notAnswered", { count: unanswered })}
              </p>
            ) : (
              <ul className="space-y-1 text-xs">
                {given.map((item) => {
                  const a = mine[item.id];
                  return (
                    <li key={item.id}>
                      <span className="text-muted-foreground">
                        {t(item.prompt)}
                      </span>
                      <br />
                      {a.status === "skipped" ? (
                        <em>{tr("dccSummary.skipped")}</em>
                      ) : (
                        <span>{chosenText(a, suggestions)}</span>
                      )}
                    </li>
                  );
                })}
                {unanswered > 0 && (
                  <li className="text-muted-foreground">
                    {tr("dccSummary.notAnswered", { count: unanswered })}
                  </li>
                )}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
};
