import React from "react";
import { useDates } from "@/i18n/dates";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { useQuotaStore } from "@/store/quotaStore";
import { reportAiError, syncQuota } from "@/store/aiErrors";
import {
  FileText,
  Link2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useTaskStore } from "@/store/taskStore";
import { useProjectStore } from "@/store/projectStore";
import { useDmpStore } from "@/store/dmpStore";
import { useCurrentUser } from "@/store/authStore";
import { userFullName } from "@/schemas/user";
import { toastForSession, useToastStore } from "@/store/toastStore";
import { draftChecklist } from "@/api/aiResults";
import { totalTokens } from "@/api/aiContract";
import {
  awaitingVerification,
  classifyPastedEvidence,
  evidenceSatisfies,
  looksLikeDoi,
  requirementFor,
} from "@/config/task-evidence";
import { requirementMessages } from "@/components/task/requirementMessages";
import type { Task } from "@/types/task";
import { cn } from "@/utils/cn";
import { useT, type MessageKey } from "@/i18n";

/** Suggested directions: picking one writes it, in the chosen language, into the box. */
const STEP_DIRECTIONS: MessageKey[] = [
  "task.direction.moreDetail",
  "task.direction.brief",
  "task.direction.preservation",
  "task.direction.qualityChecks",
];

/** "Closed", with the day and who, as far as they're known. */
const closedSentence = (
  say: ReturnType<typeof useT>,
  date: string | undefined,
  name: string | undefined,
) =>
  date && name
    ? say("task.closedOnBy", { date, name })
    : date
      ? say("task.closedOn", { date })
      : name
        ? say("task.closedBy", { name })
        : say("task.closedPlain");

interface TaskEvidenceProps {
  task: Task;
}

/**
 * The execution half of a task: the checklist that drives progress, and the
 * evidence that makes closing it legitimate.
 */
export const TaskEvidence: React.FC<TaskEvidenceProps> = ({ task }) => {
  const {
    addChecklistItem,
    renameChecklistItem,
    toggleChecklistItem,
    removeChecklistItem,
    replaceChecklist,
    setEvidence,
    clearEvidence,
    completeTask,
    reopenTask,
  } = useTaskStore();
  const { projects, uploadFile, getUser } = useProjectStore();
  const me = useCurrentUser();
  const say = useT();
  const dates = useDates();
  // The server records who closed it by id; name them when we know them.
  const closer = task.completed_by ? getUser(task.completed_by) : undefined;
  const closedBy =
    task.completed_by && task.completed_by === me?.user_id
      ? say("task.closedByYou")
      : closer
        ? userFullName(closer)
        : undefined;
  const draftProjectId = useDmpStore((s) => s.draft.project_id);
  const dmps = useDmpStore((s) => s.dmps);
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const hasTokensFor = useQuotaStore((s) => s.hasTokensFor);
  const toast = useToastStore((s) => s.toast);

  const [newStep, setNewStep] = React.useState("");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draftLabel, setDraftLabel] = React.useState("");
  const [linkValue, setLinkValue] = React.useState("");
  const [direction, setDirection] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [redrafting, setRedrafting] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const plan = dmps.find((d) => d.dmp_id === task.dmp_id);
  const projectId =
    (task.dmp_id === openDmpId ? draftProjectId : undefined) ??
    plan?.project_id ??
    draftProjectId ??
    projects[0]?.project_id;

  const checklist = task.checklist ?? [];
  const doneCount = checklist.filter((i) => i.done).length;
  const requirement = requirementFor(task);
  const copy = requirementMessages[requirement];
  const satisfied = evidenceSatisfies(task);
  const unverified = awaitingVerification(task);
  const isDone = task.status === "done";
  const taskId = task.task_id as string;

  const attach = async (file: File) => {
    if (!projectId) {
      toast({
        title: { key: "task.noProject" },
        description: { key: "task.noProjectHint" },
        variant: "destructive",
      });
      return;
    }
    const session = currentSession();
    setUploading(true);
    try {
      const record = await uploadFile({
        file,
        projectId,
        purpose: "task_deliverable",
      });
      // Uploaded for someone who has signed out since: nothing more is
      // recorded in the next person's name, nor told to them.
      if (!isCurrentSession(session)) return;
      setEvidence(taskId, {
        type: "file",
        ref: record.file_id as string,
        label: record.filename,
      });
      toast({ title: { key: "task.fileAttached", vars: { name: file.name } } });
    } finally {
      setUploading(false);
    }
  };

  const attachLink = () => {
    const value = linkValue.trim();
    if (!value) return;
    setEvidence(taskId, classifyPastedEvidence(value));
    setLinkValue("");
  };

  const close = async () => {
    const tell = toastForSession();
    if (await completeTask(taskId)) {
      tell({ title: { key: "task.closed" }, description: task.title });
    } else {
      tell({
        title: { key: "task.evidenceNeeded" },
        description: copy.hint,
        variant: "destructive",
      });
    }
  };

  const redraft = async () => {
    const session = currentSession();
    setRedrafting(true);
    try {
      // The server drafts for this task's own output, found from the task.
      const { steps, result } = await draftChecklist(
        task.dmp_id,
        taskId,
        direction,
      );
      // As for a file: once someone else signs in, it stops quietly.
      if (!isCurrentSession(session)) return;
      if (steps.length === 0) {
        toast({
          title: { key: "task.noStepsBack" },
          description: { key: "task.noStepsBackHint" },
          variant: "destructive",
        });
        return;
      }
      if (!(await replaceChecklist(taskId, steps))) return;
      toast({
        title: { key: "task.stepsDrafted", vars: { count: steps.length } },
        description: {
          key: "task.stepsDraftedHint",
          vars: { tokens: totalTokens(result.usage).toLocaleString() },
        },
      });
      setDirection("");
    } catch (err) {
      if (!isCurrentSession(session)) return;
      reportAiError(err, { title: "task.draftStepsFailed", retry: redraft });
    } finally {
      setRedrafting(false);
      syncQuota();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {say(
              checklist.length === 1
                ? "task.stepsDone.one"
                : "task.stepsDone.other",
              { done: doneCount, total: checklist.length },
            )}
          </span>
          <span className="tabular-nums">{task.progress_percent}%</span>
        </div>
        <ProgressBar
          value={task.progress_percent}
          label={say("task.progressOf", { title: task.title })}
        />
      </div>

      {/* Checklist — no dates, no status of its own, just the steps. */}
      <div className="space-y-1.5">
        {checklist.map((item) => (
          <div key={item.item_id} className="group flex items-center gap-2">
            <input
              type="checkbox"
              checked={item.done}
              disabled={isDone}
              aria-label={item.label}
              onChange={() => toggleChecklistItem(taskId, item.item_id)}
              className="h-4 w-4 shrink-0 rounded border-input accent-primary"
            />
            {editing === item.item_id ? (
              <Input
                autoFocus
                value={draftLabel}
                aria-label={say("task.renameStep", { label: item.label })}
                className="h-8"
                onChange={(e) => setDraftLabel(e.target.value)}
                onBlur={() => {
                  renameChecklistItem(taskId, item.item_id, draftLabel);
                  setEditing(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <button
                type="button"
                disabled={isDone}
                onClick={() => {
                  setEditing(item.item_id);
                  setDraftLabel(item.label);
                }}
                className={cn(
                  "min-w-0 flex-1 truncate text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  item.done && "text-muted-foreground line-through",
                )}
              >
                {item.label}
              </button>
            )}
            {!isDone && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0 text-destructive opacity-0 transition-opacity hover:bg-destructive/10 group-hover:opacity-100"
                aria-label={say("task.removeStep", { label: item.label })}
                onClick={() => removeChecklistItem(taskId, item.item_id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ))}

        {!isDone && (
          <div className="flex items-center gap-2 pt-1">
            <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <Input
              value={newStep}
              aria-label={say("task.newStep")}
              placeholder={say("task.addStep")}
              className="h-8"
              onChange={(e) => setNewStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newStep.trim()) {
                  addChecklistItem(taskId, newStep);
                  setNewStep("");
                }
              }}
            />
          </div>
        )}
      </div>

      {/* Evidence — what the stage demands before this can be closed. */}
      <div className="space-y-2 rounded-md border bg-background p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{say("task.evidence")}</p>
          <Chip
            variant={
              requirement === "declared"
                ? "neutral"
                : requirement === "system_verified"
                  ? "ai"
                  : "warn"
            }
          >
            {requirement !== "declared" && <Lock className="h-3 w-3" />}
            {say(copy.label.key)}
          </Chip>
        </div>
        <p className="text-xs text-muted-foreground">{say(copy.hint.key)}</p>

        {task.evidence.type !== "none" ? (
          <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 p-2">
            <span className="flex min-w-0 items-center gap-2 text-xs">
              {task.evidence.type === "file" ? (
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : task.evidence.type === "rdm_deposit" ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-ok" />
              ) : (
                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="truncate">
                {task.evidence.label ?? task.evidence.ref}
              </span>
            </span>
            {!isDone && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label={say("task.removeEvidence")}
                onClick={() => clearEvidence(taskId)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ) : (
          !isDone && (
            <div className="space-y-2">
              <Button
                size="sm"
                variant="outline"
                isLoading={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <UploadIcon className="mr-1.5 h-3.5 w-3.5" />
                {say("task.attachFile")}
              </Button>
              <input
                ref={fileRef}
                type="file"
                className="sr-only"
                aria-label={say("task.attachOutputFile")}
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) attach(picked);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-2">
                <Input
                  value={linkValue}
                  aria-label={say("task.evidenceLink")}
                  placeholder={say("task.evidenceLinkPlaceholder")}
                  className="h-8"
                  onChange={(e) => setLinkValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && attachLink()}
                />
                <Button
                  size="sm"
                  disabled={!linkValue.trim()}
                  onClick={attachLink}
                >
                  {say("task.add")}
                </Button>
              </div>
            </div>
          )
        )}

        {unverified && (
          <p className="text-xs text-warn">
            {say(
              looksLikeDoi(task.evidence?.ref ?? "")
                ? "task.doiUnverified"
                : "task.linkUnverified",
            )}
          </p>
        )}
      </div>

      {isDone ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {closedSentence(
              say,
              task.completed_at
                ? dates.date(new Date(task.completed_at), "system")
                : undefined,
              closedBy,
            )}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => reopenTask(taskId)}
          >
            {say("task.reopen")}
          </Button>
        </div>
      ) : (
        <div className="space-y-1">
          <Button className="w-full" disabled={!satisfied} onClick={close}>
            {say("task.markDone")}
          </Button>
          {!satisfied && (
            <p className="text-xs text-warn">{say(copy.hint.key)}</p>
          )}
        </div>
      )}

      {/* Redraft the steps from the plan, steered in your own words. */}
      <div className="rounded-md border border-dashed p-3">
        <p className="text-xs font-medium">{say("task.redraftTitle")}</p>
        <Input
          className="mt-2 h-8"
          value={direction}
          aria-label={say("task.direction")}
          placeholder={say("task.directionPlaceholder")}
          onChange={(e) => setDirection(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {STEP_DIRECTIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(say(d))}
              className="rounded-full border px-2 py-0.5 text-xs transition-colors hover:border-ai hover:text-ai focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {say(d)}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          variant="ai"
          className="mt-2"
          isLoading={redrafting}
          disabled={isDone || !hasTokensFor(400)}
          onClick={redraft}
        >
          <Sparkles className="mr-1.5 h-3.5 w-3.5" />
          {say("task.redraft")}
        </Button>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {say("task.redraftKeepsTicked")}
        </p>
      </div>
    </div>
  );
};
