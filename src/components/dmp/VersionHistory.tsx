import React from "react";
import { useDates } from "@/i18n/dates";
import { useNavigate } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import {
  aboutPlan,
  isOnPlan,
  useDmpStore,
  type PlanVersion,
} from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";
import { usePlanPath, useRoutePlanId } from "@/routes/planRoutes";
import { useT, type MessageKey } from "@/i18n";

const STATE: Record<
  "in_force" | "superseded" | "rejected" | "pending",
  { label: MessageKey; tone: string }
> = {
  in_force: { label: "reviewHistory.inForce", tone: "bg-ok-subtle text-ok" },
  superseded: {
    label: "versions.superseded",
    tone: "bg-muted text-muted-foreground",
  },
  rejected: {
    label: "reviewHistory.status.rejected",
    tone: "bg-warn-subtle text-warn",
  },
  pending: {
    label: "versions.waiting",
    tone: "bg-accent text-accent-foreground",
  },
};

const stateOf = (v: PlanVersion, active?: number) =>
  v.status === "pending"
    ? "pending"
    : v.status === "rejected"
      ? "rejected"
      : v.number === active
        ? "in_force"
        : "superseded";

/**
 * Every version of the plan, newest first, with a way to bring an earlier one
 * back. Restoring only loads it into the editor: from there it's an ordinary
 * edit against the version in force, minor or major like any other.
 */
export const VersionHistory: React.FC = () => {
  const say = useT();
  const navigate = useNavigate();
  const plan = usePlanPath();
  const confirm = useConfirm();
  const toast = useToastStore((s) => s.toast);
  const restoreVersion = useDmpStore((s) => s.restoreVersion);
  const dmpId = useRoutePlanId();
  const record = useDmpStore((s) =>
    s.dmps.find((d) => d.dmp_id === s.openDmpId),
  );
  const dates = useDates();
  if (!record || record.versions.length === 0) return null;

  const active = record.active_version;
  const versions = [...record.versions].sort((a, b) => b.number - a.number);

  const restore = async (v: PlanVersion) => {
    const reopening = v.status === "rejected";
    const ok = await confirm({
      title: say("versions.restoreTitle", { number: v.number }),
      description: say(
        reopening ? "versions.restoreSentBack" : "versions.restoreEarlier",
        // None in force: worded as it was.
        { active: String(active) },
      ),
      confirmLabel: say("versions.restoreNumber", { number: v.number }),
    });
    if (!ok || !(await restoreVersion(dmpId, v.number))) return;
    toast({
      title: aboutPlan(say("versions.loaded", { number: v.number }), dmpId),
      description: say("versions.loadedHint"),
    });
    // Moved to another plan meanwhile: not taken back to this one.
    if (isOnPlan(dmpId)) navigate(plan.edit("general"));
  };

  return (
    <section
      aria-label={say("reviewPage.versionHistory")}
      className="rounded-lg border bg-card p-5 text-left"
    >
      <h2 className="text-sm font-semibold">
        {say("reviewPage.versionHistory")}
      </h2>
      <ol className="mt-3 divide-y">
        {versions.map((v) => {
          const state = STATE[stateOf(v, active)];
          const when = v.decided_at ?? v.created_at;
          const canRestore = v.status !== "pending" && v.number !== active;
          return (
            <li
              key={v.number}
              className="flex flex-wrap items-start gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">
                    {say("reviewPage.version", { number: v.number })}
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 text-[11px] font-medium leading-5",
                      state.tone,
                    )}
                  >
                    {say(state.label)}
                  </span>
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">
                    {say(`reviewHistory.edit.${v.edit_type}`)}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {dates.date(when, "dayMonthYear")}
                  {v.approver &&
                    ` · ${v.approver.name} (${v.approver.position})`}
                  {v.number > 1 &&
                    ` · ${say(v.changes.length === 1 ? "versions.changes.one" : "versions.changes.other", { count: v.changes.length })}`}
                  {v.minor_edits.length > 0 &&
                    ` · ${say(v.minor_edits.length === 1 ? "versions.minorEdits.one" : "versions.minorEdits.other", { count: v.minor_edits.length })}`}
                  {v.restored_from !== undefined &&
                    ` · ${say("versions.restores", { number: v.restored_from })}`}
                </p>
                {v.note && <p className="mt-1 text-xs text-warn">“{v.note}”</p>}
              </div>
              {canRestore && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void restore(v)}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {say("versions.restore")}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
