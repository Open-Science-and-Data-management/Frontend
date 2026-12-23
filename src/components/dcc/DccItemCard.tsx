import React from "react";
import { Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/ui/confirm-provider";
import { draftMatch, itemStatus } from "@/config/dcc/progress";
import { optionsFor } from "@/config/dcc/options";
import { t, type DccItem } from "@/config/dcc/types";
import { translate as tr, useT } from "@/i18n";
import type { WritePlan } from "@/config/dcc/writes";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { DccOptionCard, fieldLabel } from "./DccOptionCard";
import { canChooseOption } from "./canChooseOption";
import { stillSet } from "./stillSet";
import { usePlanPath } from "@/routes/planRoutes";

type Obj = Record<string, unknown>;

const formatValue = (v: unknown): string => {
  if (v == null || v === "") return tr("dcc.value.empty");
  if (typeof v === "boolean") return v ? tr("dcc.value.yes") : tr("dcc.value.no");
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v))
    return v.length === 0 ? tr("dcc.value.empty") : v.map(formatValue).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

/** Where each confirm field is edited; its label comes from fieldLabel. */
const CONFIRM_SECTIONS: Record<string, string> = {
  title: "general",
  contributor: "people",
  begin_date: "general",
  end_date: "general",
  description: "general",
};

const contributorNames = (v: unknown): string =>
  Array.isArray(v)
    ? v.map((c) => (c as { name?: string }).name).filter(Boolean).join(", ")
    : "";

/** Asks before a choice overwrites the draft or needs a major edit. */
export const useConfirmWrite = () => {
  const confirm = useConfirm();
  return async (plan: WritePlan): Promise<boolean> => {
    const lines = plan.conflicts.map((c, i) => (
      <p key={i}>
        {tr("dcc.confirm.line", {
          field: fieldLabel(c.write.field),
          from: formatValue(c.from),
          to: formatValue(c.to),
        })}
      </p>
    ));
    const major =
      plan.majorTrigger && useDmpStore.getState().activeVersion() !== undefined;
    return confirm({
      title: tr("dcc.confirm.title"),
      description: (
        <div className="space-y-1">
          {lines}
          {major && <p>{tr("dcc.confirm.major")}</p>}
        </div>
      ),
      confirmLabel: tr("dcc.confirm.change"),
      cancelLabel: tr("dcc.confirm.cancel"),
      variant: "default",
    });
  };
};


interface DccItemCardProps {
  item: DccItem;
  disabled: boolean;
}

export const DccItemCard: React.FC<DccItemCardProps> = ({ item, disabled }) => {
  const navigate = useNavigate();
  const plan = usePlanPath();
  const confirmWrite = useConfirmWrite();
  const draft = useDmpStore((s) => s.draft) as unknown as Obj;
  const answer = useDccStore((s) => s.answers[item.id]);
  const answers = useDccStore((s) => s.answers);
  const { choose, answerOther, skip, clear, confirmItem } = useDccStore.getState();

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [otherOpen, setOtherOpen] = React.useState(false);
  const [otherText, setOtherText] = React.useState(answer?.other_text ?? "");
  const [scope, setScope] = React.useState<"all" | "some">(
    answer?.dataset_ids ? "some" : "all",
  );
  const [pickedDatasets, setPickedDatasets] = React.useState<string[]>(
    answer?.dataset_ids ?? [],
  );

  const status = itemStatus(answers, item.id);
  // AI suggestions only exist in server mode; local and memory never show them.
  const mode = useDccStore((s) => s.mode);
  const suggestion = useDccStore((s) => s.suggestions[item.id]);
  const aiSuggestion = mode === "server" ? suggestion : undefined;
  // On items that write to the plan the registry's options always stay.
  const options = optionsFor(item, aiSuggestion);
  const registryShown = options === item.options;
  const datasets = ((draft.dataset as Obj[] | undefined) ?? []).filter(
    (d) => typeof d.dataset_id === "string",
  );
  const hasDatasetWrite = (item.options ?? []).some((o) =>
    o.writes?.some((w) => w.target === "dataset"),
  );
  const noDataset =
    hasDatasetWrite && ((draft.dataset as unknown[] | undefined) ?? []).length === 0;
  // The draft can only match registry options.
  const matched = registryShown ? draftMatch(item, draft as never) : undefined;
  // A recommendation counts only when it names an option on screen.
  const aiPick = options.some((o) => o.id === aiSuggestion?.recommended_option_id)
    ? aiSuggestion?.recommended_option_id
    : undefined;
  const selected = answer?.status === "answered" ? answer.option_ids : [];
  const planProjectId = useDmpStore(
    (s) => s.dmps.find((d) => d.dmp_id === s.openDmpId)?.project_id,
  );
  const project = useProjectStore((s) =>
    planProjectId ? s.projects.find((p) => p.project_id === planProjectId) : undefined,
  );
  const sourceKey =
    item.kind === "confirm" || answer || aiSuggestion || !project
      ? undefined
      : project.proposal_file_id
        ? "dcc.source.noSuggestion"
        : "dcc.source.noProposal";
  const sourceId = `dcc-${item.id}-source`;
  const say = useT();

  const run = async (fn: () => Promise<"saved" | "cancelled" | "error" | void>) => {
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result === "error") setError(tr("dcc.saveError"));
    } catch {
      setError(tr("dcc.saveError"));
    } finally {
      setBusy(false);
    }
  };

  const datasetIdsFor = (): string[] | undefined =>
    hasDatasetWrite && datasets.length > 1 && scope === "some"
      ? pickedDatasets
      : undefined;

  const pickerActive = hasDatasetWrite && datasets.length > 1;
  const choosable =
    !pickerActive || canChooseOption({ scope, selected: pickedDatasets });

  const pick = (optionId: string) => {
    if (!choosable) return;
    if (item.kind === "multi") {
      const next = selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
      if (next.length === 0) return run(() => clear(item.id));
      return run(() => choose(item.id, next, { datasetIds: datasetIdsFor(), confirm: confirmWrite }));
    }
    return run(() =>
      choose(item.id, [optionId], { datasetIds: datasetIdsFor(), confirm: confirmWrite }),
    );
  };

  const edit = (section: string, field?: string) =>
    navigate(plan.edit(section, field));

  const stillSetLines = stillSet(item, answer, draft);

  return (
    <section
      aria-labelledby={`dcc-${item.id}`}
      className="space-y-3 rounded-lg border bg-card p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={`dcc-${item.id}`} className="font-medium">
          <span className="mr-2 text-muted-foreground">{item.id}</span>
          {t(item.prompt)}
        </h3>
        {status === "answered" && <Chip variant="ok">{tr("dcc.status.answered")}</Chip>}
        {status === "skipped" && <Chip variant="neutral">{tr("dcc.status.skipped")}</Chip>}
      </div>
      {item.hint && <p className="text-sm text-muted-foreground">{t(item.hint)}</p>}
      {sourceKey && (
        <p id={sourceId} className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{say(sourceKey)}</span>
        </p>
      )}
      {aiSuggestion?.quote && (
        <p className="text-sm text-muted-foreground">
          {tr("dcc.quote", { quote: aiSuggestion.quote })}
        </p>
      )}

      {item.kind === "confirm" && (
        <div className="space-y-2">
          {(item.confirmFields ?? []).map((field) => {
            const meta = {
              label: fieldLabel(field),
              section: CONFIRM_SECTIONS[field] ?? "general",
            };
            const value =
              field === "contributor"
                ? contributorNames(draft[field])
                : formatValue(draft[field]);
            return (
              <div
                key={field}
                className="flex items-start justify-between gap-3 rounded-md bg-muted/50 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">{meta.label}</div>
                  <div className="break-words">{value || tr("dcc.value.empty")}</div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => edit(meta.section, field)}
                >
                  {tr("dcc.edit")}
                </Button>
              </div>
            );
          })}
          <Button
            type="button"
            size="sm"
            disabled={disabled || busy}
            onClick={() => run(() => confirmItem(item.id))}
          >
            {tr("dcc.confirmItem")}
          </Button>
        </div>
      )}

      {item.kind !== "confirm" && (
        <>
          {hasDatasetWrite && datasets.length > 1 && (
            <div className="space-y-2 rounded-md bg-muted/50 p-3 text-sm">
              <div role="radiogroup" className="flex flex-wrap gap-4">
                {(
                  [
                    ["all", tr("dcc.scope.all")],
                    ["some", tr("dcc.scope.some")],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`scope-${item.id}`}
                      checked={scope === value}
                      disabled={disabled}
                      onChange={() => setScope(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
              {scope === "some" && (
                <div className="space-y-1">
                  {datasets.map((d) => {
                    const id = d.dataset_id as string;
                    return (
                      <label key={id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pickedDatasets.includes(id)}
                          disabled={disabled}
                          onChange={(e) =>
                            setPickedDatasets((cur) =>
                              e.target.checked ? [...cur, id] : cur.filter((x) => x !== id),
                            )
                          }
                        />
                        {formatValue(d.title ?? d.name ?? id)}
                      </label>
                    );
                  })}
                  {!choosable && (
                    <p className="text-sm text-destructive">{tr("dcc.scope.pickOne")}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            role={item.kind === "multi" ? "group" : "radiogroup"}
            aria-labelledby={`dcc-${item.id}`}
            aria-describedby={sourceKey ? sourceId : undefined}
            className="space-y-2"
          >
            {options.map((option) => (
              <DccOptionCard
                key={option.id}
                option={option}
                multi={item.kind === "multi"}
                selected={selected.includes(option.id)}
                badge={
                  aiPick === option.id
                    ? tr("dcc.badge.ai", { label: t(option.label) })
                    : matched?.id === option.id
                      ? tr("dcc.badge.draft", { label: t(option.label) })
                      : undefined
                }
                disabled={disabled || busy || !choosable}
                onSelect={() => pick(option.id)}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || busy}
              onClick={() => setOtherOpen((v) => !v)}
            >
              {tr("dcc.other")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || busy}
              onClick={() => run(() => skip(item.id))}
            >
              {tr("dcc.skip")}
            </Button>
            {answer && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || busy}
                onClick={() => run(() => clear(item.id))}
              >
                {tr("dcc.clear")}
              </Button>
            )}
          </div>

          {(otherOpen || answer?.other_text) && (
            <div className="space-y-2">
              <Textarea
                aria-label={tr("dcc.other")}
                value={otherText}
                maxLength={2000}
                disabled={disabled}
                onChange={(e) => setOtherText(e.target.value)}
              />
              <Button
                type="button"
                size="sm"
                disabled={disabled || busy || otherText.trim() === ""}
                onClick={() => run(() => answerOther(item.id, otherText.trim()))}
              >
                {tr("dcc.save")}
              </Button>
            </div>
          )}

          {stillSetLines.map((line) => (
            <div
              key={`${line.target}:${line.field}`}
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <span>
                {tr("dcc.stillSet", {
                  field: fieldLabel(line.field),
                  value: formatValue(line.value),
                })}
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={disabled}
                onClick={() => edit(line.section, line.fieldId)}
              >
                {tr("dcc.edit")}
              </Button>
            </div>
          ))}

          {item.action === "go-to-costs" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => edit("people")}
            >
              {tr("dcc.addCosts")}
            </Button>
          )}

          {noDataset && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {answer?.status === "answered" && selected.length > 0
                  ? tr("dcc.noDatasets.saved")
                  : tr("dcc.noDatasets.hint")}
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={disabled}
                onClick={() => edit("dataset")}
              >
                {tr("dcc.addDataset")}
              </Button>
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
};
