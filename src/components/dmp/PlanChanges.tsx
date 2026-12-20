import React from "react";
import { translate as tr } from "@/i18n";
import { useChangeLabel, useChangeText } from "@/hooks/useChangeText";
import { Send, Check, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { aboutPlan, useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { useOpenPlanMode } from "@/hooks/usePlanMode";
import { activation } from "@/config/plan-mode";
import { countBy, diffPlans, editTypeOf, sameAt } from "@/config/plan-diff";
import { cn } from "@/utils/cn";
import { useConfirm } from "@/components/ui/confirm-provider";
import { MajorEditList } from "@/components/dmp/EditApprovedPlan";
import { useRoutePlanId } from "@/routes/planRoutes";

/**
 * What the open draft would change about the plan in force, and the one action
 * that fits those changes.
 *
 * The split isn't a preference: a minor edit is applied and logged, anything
 * carrying a commitment becomes a numbered version somebody has to decide on.
 */
export const PlanChanges: React.FC = () => {
  const changeText = useChangeText();
  const changeLabel = useChangeLabel();
  const draft = useDmpStore((s) => s.draft);
  const dmps = useDmpStore((s) => s.dmps);
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const saveMinorEdits = useDmpStore((s) => s.saveMinorEdits);
  const submitRevision = useDmpStore((s) => s.submitRevision);
  const finalize = useDmpStore((s) => s.finalize);
  const restoreVersion = useDmpStore((s) => s.restoreVersion);
  const dmpId = useRoutePlanId();
  const restoredFrom = useDmpStore((s) => s.restoredFrom);
  const confirm = useConfirm();
  const toast = useToastStore((s) => s.toast);
  const route = activation(useOpenPlanMode());

  const record = dmps.find((d) => d.dmp_id === openDmpId);
  const active = record?.versions.find(
    (v) => v.number === record.active_version,
  );
  const pending = record?.versions.find((v) => v.status === "pending");
  const rejected = [...(record?.versions ?? [])]
    .reverse()
    .find((v) => v.status === "rejected");

  // With a revision waiting, its changes are already with the committee:
  // only what's new beyond it — and isn't just the version in force — counts.
  const changes = React.useMemo(() => {
    if (!active) return [];
    if (!pending) return diffPlans(active.snapshot, draft);
    return diffPlans(pending.snapshot, draft).filter(
      (c) => !c.target || !sameAt(draft, active.snapshot, c.target),
    );
  }, [active, pending, draft]);

  // Before anything is in force the panel has one job: carry the committee's
  // reason back to the editor where it gets acted on.
  if (!active) {
    if (!rejected || pending) return null;
    return (
      <div className="space-y-1.5 rounded-lg border border-warn/40 bg-warn-subtle/40 p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-warn">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Version {rejected.number} was sent back
        </h3>
        {rejected.note && <p className="text-xs">“{rejected.note}”</p>}
        <p className="text-xs text-muted-foreground">
          Revise the plan, then review &amp; submit it again.
        </p>
      </div>
    );
  }

  const { minor, major } = countBy(changes);
  const needsReview = editTypeOf(changes) === "major" && changes.length > 0;

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div>
        <h3 className="text-sm font-semibold">
          {tr("changes.inForce", { number: active.number })}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {pending
            ? changes.length === 0
              ? tr("changes.nothingSincePending", { number: pending.number })
              : tr("changes.newSincePending", {
                  count: changes.length,
                  number: pending.number,
                })
            : changes.length === 0
              ? tr("changes.matches")
              : tr("changes.counts", { minor, major })}
        </p>
      </div>

      {changes.length === 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none hover:text-foreground">
            {tr("changes.whatNeedsSignOff")}
          </summary>
          <MajorEditList />
        </details>
      )}

      {pending && (
        <p className="flex items-start gap-1.5 rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
          <Send className="mt-0.5 h-3 w-3 shrink-0" />
          Version {pending.number} is waiting on a decision. Version{" "}
          {active.number} keeps running until then.
        </p>
      )}

      {rejected && !pending && (
        <p className="flex items-start gap-1.5 rounded-md border border-warn/40 bg-warn-subtle/40 p-2 text-xs text-warn">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          Version {rejected.number} came back: {rejected.note}
        </p>
      )}

      {restoredFrom !== null && changes.length > 0 && (
        <p className="rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
          These changes restore version {restoredFrom}.
        </p>
      )}

      {changes.length > 0 && (
        <ul className="space-y-1.5">
          {changes.map((change) => (
            <li key={change.path} className="text-xs">
              <div className="flex items-start gap-1.5">
                <span
                  className={cn(
                    "mt-0.5 shrink-0 rounded px-1 text-[10px] font-semibold uppercase leading-4",
                    change.edit_type === "major"
                      ? "bg-warn-subtle text-warn"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {change.edit_type}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {changeLabel(change)}
                  </span>
                  <span className="block truncate text-muted-foreground">
                    {changeText(change)}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {changes.length > 0 &&
        (needsReview && pending ? (
          // One decision at a time.
          <p className="rounded-md border border-warn/40 bg-warn-subtle/40 p-2 text-xs text-warn">
            Version {pending.number} is still waiting on a decision. Changes
            that need sign-off can be submitted once it's decided. Minor fixes
            can be saved now.
          </p>
        ) : needsReview ? (
          <>
            <Button
              className="w-full"
              onClick={async () => {
                if (route.by === "self") {
                  // Nobody to wait on: the version is raised and decided at once.
                  if (await finalize(dmpId))
                    toast({ title: aboutPlan(tr("changes.newVersionInForce"), dmpId) });
                } else if (await submitRevision(dmpId)) {
                  toast({ title: aboutPlan(tr("changes.revisionSubmitted"), dmpId) });
                }
              }}
            >
              <Send className="mr-2 h-4 w-4" />
              {route.by === "self"
                ? tr("changes.finalizeNew")
                : tr("changes.submitForApproval")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {tr(
                route.by === "self"
                  ? major === 1
                    ? "changes.majorSelf.one"
                    : "changes.majorSelf"
                  : major === 1
                    ? "changes.majorCommittee.one"
                    : "changes.majorCommittee",
                { count: major },
              )}
            </p>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                if (await saveMinorEdits(dmpId))
                  toast({ title: aboutPlan(tr("changes.saved"), dmpId) });
              }}
            >
              <Check className="mr-2 h-4 w-4" />
              {pending
                ? tr("changes.saveFix", { number: active.number })
                : tr("changes.save")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {pending
                ? tr("changes.fixPending", {
                    active: active.number,
                    pending: pending.number,
                  })
                : tr("changes.fixActive", { number: active.number })}
            </p>
          </>
        ))}

      {changes.length > 0 && (
        <button
          type="button"
          onClick={async () => {
            if (
              await confirm({
                title: tr("changes.discard.title"),
                description: tr("changes.discard.body", { number: active.number }),
                confirmLabel: tr("editor.discard.confirm"),
              })
            ) {
              if (await restoreVersion(dmpId, active.number))
                toast({
                  title: aboutPlan(tr("changes.backTo", { number: active.number }), dmpId),
                });
            }
          }}
          className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Discard changes and go back to version {active.number}
        </button>
      )}
    </div>
  );
};
