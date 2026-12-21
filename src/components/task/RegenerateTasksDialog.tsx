import React from "react";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { reportAiError, syncQuota } from "@/store/aiErrors";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTaskStore } from "@/store/taskStore";
import { outputsInForce, type DmpRecord } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { estimateCost, TASK_DIRECTIONS } from "@/api/aiApi";
import { useT } from "@/i18n";
import { draftTasks } from "@/api/aiResults";
import { totalTokens } from "@/api/aiContract";
import { cn } from "@/utils/cn";
import { currentSession, isCurrentSession } from "@/config/current-user";

interface RegenerateTasksDialogProps {
  plan: DmpRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const RegenerateTasksDialog: React.FC<RegenerateTasksDialogProps> = ({
  plan,
  open,
  onOpenChange,
}) => {
  const say = useT();
  const tasks = useTaskStore((s) => s.tasks);
  const replaceGeneratedTasks = useTaskStore((s) => s.replaceGeneratedTasks);
  const addGeneratedTasks = useTaskStore((s) => s.addGeneratedTasks);
  const hasTokensFor = useQuotaStore((s) => s.hasTokensFor);
  const tokensLeft = useQuotaStore((s) => s.tokensLeft);
  const toast = useToastStore((s) => s.toast);

  const [direction, setDirection] = React.useState("");
  const [running, setRunning] = React.useState(false);

  // From the version in force: an output in a revision still waiting on a
  // decision isn't approved, so it gets no tasks yet.
  const allOutputs = outputsInForce(plan);
  // A new output added to an approved plan usually wants tasks of its own,
  // without disturbing the ones already running.
  const untouchedOutputs = allOutputs.filter(
    (d) =>
      !tasks.some(
        (t) => t.dmp_id === plan.dmp_id && t.dataset_id === d.dataset_id,
      ),
  );
  const [newOnly, setNewOnly] = React.useState(untouchedOutputs.length > 0);
  const outputs = newOnly ? untouchedOutputs : allOutputs;
  const cost = estimateCost.generateTasks(outputs.length);
  const affordable = hasTokensFor(cost);

  // Spelled out before the run: what goes, and what is protected.
  const planTasks = tasks.filter((t) => t.dmp_id === plan.dmp_id);
  const replaceable = planTasks.filter(
    (t) =>
      t.generated_by === "ai" &&
      t.status === "todo" &&
      t.progress_percent === 0 &&
      t.evidence.type === "none",
  );
  const protectedCount = planTasks.length - replaceable.length;

  const run = async () => {
    // Whose run this is, from the moment it's asked for: once someone else
    // signs in, it stops quietly. Nothing saved in their name, no notice,
    // no error and no quota refresh for them (Phase 7).
    const session = currentSession();
    const stale = () => !isCurrentSession(session);
    setRunning(true);
    try {
      // Drafted by the server from the version in force; saved only here.
      const { tasks: rows, result: run } = await draftTasks(plan.dmp_id, {
        direction,
        datasetIds: outputs.map((d) => d.dataset_id as string),
      });
      if (stale()) return;
      if (rows.length === 0) {
        toast({
          title: { key: "task.regen.none" },
          description: { key: "task.regen.noneHint" },
          variant: "destructive",
        });
        return;
      }
      // Adding tasks for a new output must not disturb the rest of the board.
      const result = newOnly
        ? (await addGeneratedTasks(plan.dmp_id, rows))
          ? { added: rows.length, removed: 0, kept: 0 }
          : null
        : await replaceGeneratedTasks(plan.dmp_id, rows);
      if (!result) return;
      const tokens = totalTokens(run.usage);
      toast({
        title: { key: "task.regen.done", vars: { count: result.added } },
        description: {
          key: "task.regen.doneHint",
          vars: {
            removed: result.removed,
            kept: result.kept,
            tokens: tokens.toLocaleString(),
          },
        },
      });
      onOpenChange(false);
      setDirection("");
    } catch (err) {
      if (stale()) return;
      reportAiError(err, { title: "task.regen.failed", retry: run });
    } finally {
      // The button is freed whoever is signed in now.
      setRunning(false);
      if (!stale()) syncQuota();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border bg-card p-6 text-card-foreground shadow-lg focus:outline-none",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-semibold">
                {say("task.regen.title")}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                {say("task.regen.intro", { plan: plan.title })}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label={say("dialog.close")}
              className="rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="-mx-1 mt-5 flex-1 space-y-4 overflow-y-auto px-1">
            <div>
              <label
                htmlFor="task-direction"
                className="mb-1 block text-sm font-medium"
              >
                {say("task.regen.direction")}
              </label>
              <Textarea
                id="task-direction"
                rows={3}
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                placeholder={say("task.regen.directionPlaceholder")}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TASK_DIRECTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    title={say(`task.regen.${d.id}.hint`)}
                    onClick={() =>
                      setDirection(say(`task.regen.${d.id}.label`))
                    }
                    className="rounded-full border px-2.5 py-0.5 text-xs transition-colors hover:border-ai hover:text-ai focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {say(`task.regen.${d.id}.label`)}
                  </button>
                ))}
              </div>
            </div>

            {untouchedOutputs.length > 0 && (
              <label className="flex items-start gap-2 rounded-md border bg-background p-3 text-xs">
                <input
                  type="checkbox"
                  checked={newOnly}
                  onChange={(e) => setNewOnly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="font-medium text-foreground">
                    {say("task.regen.newOnly")}
                  </span>{" "}
                  {say("task.regen.newOnlyHint", {
                    count: untouchedOutputs.length,
                    total: allOutputs.length,
                  })}
                </span>
              </label>
            )}

            <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">
                  {newOnly ? 0 : replaceable.length}
                </span>{" "}
                {say(
                  !newOnly && replaceable.length === 1
                    ? "task.regen.replaced.one"
                    : "task.regen.replaced.other",
                )}
              </p>
              <p className="mt-1">
                <span className="font-medium text-foreground">
                  {protectedCount}
                </span>{" "}
                {say("task.regen.kept")}
              </p>
              <p className="mt-2">
                {say("task.regen.cost", {
                  cost: cost.toLocaleString(),
                  left: formatTokensLeft(tokensLeft()),
                })}
              </p>
            </div>

            {outputs.length === 0 && (
              <p className="text-xs text-warn">{say("task.regen.noOutputs")}</p>
            )}
          </div>

          <div className="mt-5 flex justify-end gap-2 border-t pt-4">
            <DialogPrimitive.Close asChild>
              <Button variant="outline">{say("dialog.cancel")}</Button>
            </DialogPrimitive.Close>
            <Button
              variant="ai"
              isLoading={running}
              disabled={outputs.length === 0 || !affordable}
              onClick={run}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              {say("task.regen.submit")}
            </Button>
          </div>

          {!affordable && (
            <p className="mt-2 text-right text-xs text-warn">
              {say("task.regen.notEnough")}
            </p>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
