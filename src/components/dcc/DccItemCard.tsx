import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/ui/confirm-provider";
import { draftMatch, itemStatus } from "@/config/dcc/progress";
import { optionsFor } from "@/config/dcc/options";
import { t, type DccItem } from "@/config/dcc/types";
import type { WritePlan } from "@/config/dcc/writes";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { DccOptionCard, fieldLabel } from "./DccOptionCard";
import { canChooseOption } from "./canChooseOption";
import { stillSet } from "./stillSet";

type Obj = Record<string, unknown>;

const formatValue = (v: unknown): string => {
  if (v == null || v === "") return "ว่าง";
  if (typeof v === "boolean") return v ? "ใช่" : "ไม่ใช่";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v)) return v.length === 0 ? "ว่าง" : v.map(formatValue).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

const CONFIRM_FIELDS: Record<string, { label: string; section: string }> = {
  title: { label: "ชื่อแผน", section: "general" },
  contributor: { label: "ผู้ร่วมโครงการ", section: "people" },
  begin_date: { label: "วันเริ่มต้น", section: "general" },
  end_date: { label: "วันสิ้นสุด", section: "general" },
  description: { label: "คำอธิบายโครงการ", section: "general" },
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
        {`${fieldLabel(c.write.field)}: แผนร่างตั้งไว้เป็น ${formatValue(c.from)} จะเปลี่ยนเป็น ${formatValue(c.to)}`}
      </p>
    ));
    const major =
      plan.majorTrigger && useDmpStore.getState().activeVersion() !== undefined;
    return confirm({
      title: "เปลี่ยนค่าในแผนร่าง?",
      description: (
        <div className="space-y-1">
          {lines}
          {major && <p>การเปลี่ยนช่องนี้ต้องส่งแก้ไขแบบ major</p>}
        </div>
      ),
      confirmLabel: "เปลี่ยน",
      cancelLabel: "ยกเลิก",
      variant: "default",
    });
  };
};

const SAVE_ERROR ="บันทึกคำตอบไม่สำเร็จ ลองอีกครั้ง";

interface DccItemCardProps {
  item: DccItem;
  disabled: boolean;
}

export const DccItemCard: React.FC<DccItemCardProps> = ({ item, disabled }) => {
  const navigate = useNavigate();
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

  const run = async (fn: () => Promise<"saved" | "cancelled" | "error" | void>) => {
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result === "error") setError(SAVE_ERROR);
    } catch {
      setError(SAVE_ERROR);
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
    navigate(
      `/dmp/create?section=${section}${field ? `&field=${encodeURIComponent(field)}` : ""}`,
    );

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
        {status === "answered" && <Chip variant="ok">ตอบแล้ว</Chip>}
        {status === "skipped" && <Chip variant="neutral">ข้ามไปก่อน</Chip>}
      </div>
      {item.hint && <p className="text-sm text-muted-foreground">{t(item.hint)}</p>}
      {aiSuggestion?.quote && (
        <p className="text-sm text-muted-foreground">
          อ้างจาก proposal: &ldquo;{aiSuggestion.quote}&rdquo;
        </p>
      )}

      {item.kind === "confirm" && (
        <div className="space-y-2">
          {(item.confirmFields ?? []).map((field) => {
            const meta = CONFIRM_FIELDS[field] ?? { label: field, section: "general" };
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
                  <div className="break-words">{value || "ว่าง"}</div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => edit(meta.section, field)}
                >
                  แก้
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
            ถูกต้อง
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
                    ["all", "ใช้กับทุกชุดข้อมูล"],
                    ["some", "เลือกชุดข้อมูล"],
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
                    <p className="text-sm text-destructive">เลือกอย่างน้อย 1 ชุดข้อมูล</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            role={item.kind === "multi" ? "group" : "radiogroup"}
            aria-labelledby={`dcc-${item.id}`}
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
                    ? `AI แนะนำ ${t(option.label)}`
                    : matched?.id === option.id
                      ? `แผนร่างตรงกับ ${t(option.label)}`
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
              อื่น ๆ (พิมพ์เอง)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || busy}
              onClick={() => run(() => skip(item.id))}
            >
              ยังไม่แน่ใจ ข้ามไปก่อน
            </Button>
            {answer && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || busy}
                onClick={() => run(() => clear(item.id))}
              >
                ล้างคำตอบ
              </Button>
            )}
          </div>

          {(otherOpen || answer?.other_text) && (
            <div className="space-y-2">
              <Textarea
                aria-label="อื่น ๆ (พิมพ์เอง)"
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
                บันทึก
              </Button>
            </div>
          )}

          {stillSetLines.map((line) => (
            <div
              key={`${line.target}:${line.field}`}
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <span>
                แผนร่างยังตั้งไว้เป็น {fieldLabel(line.field)}: {formatValue(line.value)}
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={disabled}
                onClick={() => edit(line.section, line.fieldId)}
              >
                แก้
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
              ไปเพิ่มค่าใช้จ่าย
            </Button>
          )}

          {noDataset && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {answer?.status === "answered" && selected.length > 0
                  ? "บันทึกคำตอบแล้ว แต่แผนยังไม่มีชุดข้อมูล ค่าจึงยังไม่ถูกเขียนลงแผน"
                  : "แผนยังไม่มีชุดข้อมูล คำตอบข้อนี้จะบันทึกไว้แต่ยังไม่เขียนลงแผน"}
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={disabled}
                onClick={() => edit("dataset")}
              >
                เพิ่มชุดข้อมูลในหน้าแก้ไข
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
