import React from "react";
import { Link } from "react-router-dom";
import { DCC_CHECKLIST, DCC_SECTIONS, itemById } from "@/config/dcc";
import { answeredCount, sectionStatus } from "@/config/dcc/progress";
import { t, type DccAnswer } from "@/config/dcc/types";
import type { DccMode } from "@/api/dccApi";
import { useDccStore } from "@/store/dccStore";

type Props = { dmpId: string; variant: "rail" | "review" | "committee" };

const chosenText = (answer: DccAnswer): string => {
  const item = itemById(answer.item_id);
  const labels = answer.option_ids
    .map((id) => item?.options?.find((o) => o.id === id))
    .filter((o) => o !== undefined)
    .map((o) => t(o.label));
  if (answer.other_text) labels.push(answer.other_text);
  return labels.join(", ");
};

type ViewProps = {
  variant: Props["variant"];
  mode: DccMode | null;
  /** Answers of this plan, empty until the store holds them. */
  answers: Record<string, DccAnswer>;
  loaded: boolean;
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

  React.useEffect(() => {
    if (storeDmpId !== dmpId || status === "idle") {
      void useDccStore.getState().load(dmpId);
    }
  }, [dmpId, storeDmpId, status]);

  // Never show another plan's answers while this one loads.
  const loaded = storeDmpId === dmpId;
  return (
    <DccSummaryView
      variant={variant}
      mode={mode}
      answers={loaded ? answers : {}}
      loaded={loaded}
    />
  );
};

export const DccSummaryView: React.FC<ViewProps> = ({
  variant,
  mode,
  answers: mine,
  loaded,
}) => {
  if (variant !== "committee") {
    return (
      <div className="space-y-1 rounded-lg border bg-card p-4 text-sm">
        <p className="font-medium">
          DCC checklist: {answeredCount(mine)}/{DCC_CHECKLIST.length} answered
        </p>
        <Link
          to="/dmp/dcc"
          className="text-xs text-primary underline-offset-2 hover:underline"
        >
          Open checklist
        </Link>
      </div>
    );
  }

  if (mode !== "server" || !loaded) {
    return (
      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">DCC checklist</h2>
        <p className="text-xs text-muted-foreground">
          The researcher&apos;s checklist answers aren&apos;t on the server yet.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-sm font-semibold">DCC checklist</h2>
      {DCC_SECTIONS.map(({ section, title }) => {
        const items = DCC_CHECKLIST.filter((i) => i.section === section);
        const given = items.filter((i) => mine[i.id]);
        const unanswered = items.length - given.length;
        return (
          <div key={section} className="space-y-1">
            <h3 className="text-xs font-semibold">{t(title)}</h3>
            {sectionStatus(mine, section) === "empty" ? (
              <p className="text-xs text-muted-foreground">
                {unanswered} not answered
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
                        <em>Skipped</em>
                      ) : (
                        <span>{chosenText(a)}</span>
                      )}
                    </li>
                  );
                })}
                {unanswered > 0 && (
                  <li className="text-muted-foreground">
                    {unanswered} not answered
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
