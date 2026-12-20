import React from "react";
import { useDates } from "@/i18n/dates";
import { Chip } from "@/components/ui/chip";
import { StatusBadge } from "@/components/ui/status-badge";
import { userFullName } from "@/schemas/user";
import { useProjectStore } from "@/store/projectStore";
import type { DmpRecord, PlanVersion } from "@/store/dmpStore";
import { useT, type MessageKey } from "@/i18n";

const STATUS_TEXT: Record<PlanVersion["status"], MessageKey> = {
  draft: "reviewHistory.status.draft",
  pending: "reviewHistory.status.pending",
  approved: "reviewHistory.status.approved",
  rejected: "reviewHistory.status.rejected",
};

/**
 * Who decided, in words. The approver recorded at the time wins — it's what
 * the exports name. Older records only carry an id, or the bare "committee".
 */
export const useDeciderName = () => {
  const getUser = useProjectStore((s) => s.getUser);
  const say = useT();
  return (version: Pick<PlanVersion, "approver" | "decided_by">) => {
    if (version.approver)
      return `${version.approver.name} (${version.approver.position})`;
    const id = version.decided_by;
    if (!id) return undefined;
    if (id === "committee") return say("reviewHistory.committee");
    const user = getUser(id);
    return user ? userFullName(user) : id;
  };
};

/** Every numbered version of a plan, newest first, with how each was decided. */
export const VersionHistory: React.FC<{ record: DmpRecord }> = ({ record }) => {
  const deciderName = useDeciderName();
  const say = useT();
  const dates = useDates();
  const versions = [...record.versions].sort((a, b) => b.number - a.number);

  if (versions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {say("reviewHistory.none")}
      </p>
    );
  }

  return (
    <ol className="space-y-3">
      {versions.map((version) => (
        <li key={version.number} className="space-y-1 border-l-2 pl-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium">
              {say("reviewPage.version", { number: version.number })}
            </span>
            <StatusBadge status={version.status}>
              {say(STATUS_TEXT[version.status])}
            </StatusBadge>
            {version.number === record.active_version && (
              <Chip variant="ok">{say("reviewHistory.inForce")}</Chip>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {say("reviewHistory.submitted", {
              date: dates.date(version.created_at, "date"),
            })}
            {version.decided_at &&
              say("reviewHistory.decided", {
                date: dates.date(version.decided_at, "date"),
              })}
            {deciderName(version) &&
              say("reviewHistory.by", { name: deciderName(version) ?? "" })}
          </p>
          {version.changes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {say(
                version.changes.length === 1
                  ? "reviewHistory.changes.one"
                  : "reviewHistory.changes.other",
                {
                  count: version.changes.length,
                  type: say(`reviewHistory.edit.${version.edit_type}`),
                },
              )}
            </p>
          )}
          {version.minor_edits.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {say(
                version.minor_edits.length === 1
                  ? "reviewHistory.minorEdits.one"
                  : "reviewHistory.minorEdits.other",
                { count: version.minor_edits.length },
              )}
            </p>
          )}
          {version.note && (
            <blockquote className="rounded-md bg-muted/60 px-2 py-1.5 text-xs italic">
              “{version.note}”
            </blockquote>
          )}
        </li>
      ))}
    </ol>
  );
};
