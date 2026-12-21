import React from "react";
import { useT } from "@/i18n";
import { useDates } from "@/i18n/dates";
import { toLocalDay } from "@/utils/calendarDate";
import { Ban, Link2, Paperclip, ShieldCheck, Trash2 } from "lucide-react";
import type { Task } from "@/types/task";
import { hasRecordedWork, useTaskStore } from "@/store/taskStore";
import { useDmpStore } from "@/store/dmpStore";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  TaskLifecycleTag,
  TaskPriorityBar,
  TaskStatusBox,
} from "@/components/task/TaskMeta";
import { requirementHintMessage } from "@/components/task/requirementMessages";
import { requirementFor, toggleState } from "@/config/task-evidence";
import { toastForSession, useToastStore } from "@/store/toastStore";
import { usePlanModeFor } from "@/hooks/usePlanMode";
import { cn } from "@/utils/cn";

interface TaskCardProps {
  task: Task;
  /** Shown only when the board is mixing tasks from several plans. */
  planName?: string;
  onEdit: (task: Task) => void;
}

const EVIDENCE_ICON = {
  none: null,
  file: Paperclip,
  url: Link2,
  rdm_deposit: ShieldCheck,
} as const;

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  planName,
  onEdit,
}) => {
  const { deleteTask, cancelTask, completeTask, reopenTask } = useTaskStore();
  const say = useT();
  const dates = useDates();
  const toast = useToastStore((s) => s.toast);
  const planModeFor = usePlanModeFor();
  const confirm = useConfirm();

  const isDone = task.status === "done";
  const isCancelled = task.status === "cancelled";
  const EvidenceIcon = EVIDENCE_ICON[task.evidence.type];
  const requirement = requirementFor(task);
  const doneCount = (task.checklist ?? []).filter((i) => i.done).length;
  const taskId = task.task_id as string;
  const orphaned = useDmpStore((s) =>
    task.dataset_id ? !s.datasetExists(task.dmp_id, task.dataset_id) : false,
  );

  const planMode = planModeFor(task.dmp_id);
  const { canToggle, blockedReason } = toggleState(task, planMode);
  // Whether it's locked is toggleState's call; why, in the chosen language.
  const reason = blockedReason
    ? requirementHintMessage(requirement, planMode)
    : undefined;

  const toggle = async () => {
    if (isDone) {
      await reopenTask(taskId);
      return;
    }
    const tell = toastForSession();
    if (await completeTask(taskId)) {
      tell({ title: { key: "task.closed" }, description: task.title });
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        // Aiming at the locked box deserves an answer, not a silent jump.
        if (reason && (e.target as HTMLElement).closest('[role="img"]')) {
          toast({ title: { key: "task.evidenceNeeded" }, description: reason });
        }
        onEdit(task);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onEdit(task);
        }
      }}
      aria-label={say("task.openNamed", { title: task.title })}
      className={cn(
        "flex cursor-pointer overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isCancelled && "opacity-60",
      )}
    >
      <TaskPriorityBar priority={task.priority} className="self-stretch" />

      <div className="min-w-0 flex-1 space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <TaskStatusBox
              status={task.status}
              className={canToggle ? "mt-0.5" : "mt-1"}
              onToggle={canToggle ? toggle : undefined}
              blockedReason={reason && say(reason.key)}
              actionLabel={say(
                isDone ? "task.reopenNamed" : "task.markNamedDone",
                { title: task.title },
              )}
            />
            <div className="min-w-0">
              <h3
                className={cn(
                  "font-semibold leading-snug",
                  (isDone || isCancelled) &&
                    "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </h3>
              {planName && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {planName}
                </p>
              )}
            </div>
          </div>
          <TaskLifecycleTag
            stage={task.lifecycle_stage}
            className="mt-0.5 shrink-0"
          />
        </div>

        {task.details && !isDone && (
          <p className="text-sm text-muted-foreground">{task.details}</p>
        )}
        {task.status === "in_progress" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {say("task.stepsOf", {
                  done: doneCount,
                  total: task.checklist.length,
                })}
              </span>
              <span className="tabular-nums">{task.progress_percent}%</span>
            </div>
            <ProgressBar
              value={task.progress_percent}
              label={say("task.progressOf", { title: task.title })}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            {EvidenceIcon && (
              <span
                className={cn(
                  "inline-flex items-center gap-1",
                  task.evidence.type === "rdm_deposit" && "text-ok",
                )}
                title={task.evidence.label ?? task.evidence.ref}
              >
                <EvidenceIcon className="h-3.5 w-3.5" />
                <span className="max-w-48 truncate">
                  {task.evidence.label ?? task.evidence.ref}
                </span>
              </span>
            )}
            {orphaned && (
              <span
                className="inline-flex items-center gap-1 rounded border border-dashed border-input px-1.5 text-muted-foreground"
                title={say("task.outputRemovedHint")}
              >
                {say("task.outputRemoved")}
              </span>
            )}
            {!EvidenceIcon && requirement !== "declared" && !isCancelled && (
              <span className="text-warn">{say("task.evidenceToClose")}</span>
            )}
            {task.end_date && (
              <span>
                {say("task.dueOn", {
                  date: dates.date(toLocalDay(task.end_date), "dayMonthYear"),
                })}
              </span>
            )}
          </div>

          {hasRecordedWork(task) ? (
            // Recorded work is evidence: it can be cancelled, never deleted.
            // Finished work isn't cancelled either — it can only be reopened.
            !isCancelled &&
            !isDone && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                aria-label={say("task.cancelNamed", { title: task.title })}
                onClick={async (e) => {
                  e.stopPropagation();
                  if (
                    await confirm({
                      title: say("task.cancelConfirm"),
                      description: say("task.cancelConfirmHint"),
                      confirmLabel: say("task.cancelTask"),
                      cancelLabel: say("task.keep"),
                    })
                  )
                    cancelTask(task.task_id as string);
                }}
              >
                <Ban className="h-3.5 w-3.5" />
              </Button>
            )
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10"
              aria-label={say("task.deleteNamed", { title: task.title })}
              onClick={async (e) => {
                e.stopPropagation();
                if (
                  await confirm({
                    title: say("task.deleteConfirm"),
                    description: say("task.deleteConfirmHint"),
                    confirmLabel: say("task.deleteTask"),
                    cancelLabel: say("task.keep"),
                  })
                )
                  deleteTask(task.task_id as string);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
