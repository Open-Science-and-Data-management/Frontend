import React from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ChevronRight, History } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import type { MyDecision } from "@/hooks/useCommitteeDashboard";
import { useT } from "@/i18n";

/** What this reviewer decided lately, with the note they left. */
export const RecentDecisions: React.FC<{ items: MyDecision[] }> = ({
  items,
}) => {
  const say = useT();
  return (
    <DashboardSection
      title={say("decided.title")}
      description={say("decided.hint")}
      viewAll={{ to: "/review", label: say("reviewPage.queue") }}
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-1 py-6 text-center">
          <History className="h-6 w-6 text-muted-foreground" />
          <p className="text-sm font-medium">{say("committee.noDecisions")}</p>
          <p className="text-xs text-muted-foreground">
            {say("decided.noneHint")}
          </p>
        </div>
      ) : (
        <ul className="-mx-2">
          {items.map(({ plan, version }) => (
            <li key={`${plan.dmp_id}-${version.number}`}>
              <Link
                to={`/review/${plan.dmp_id}`}
                className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {plan.title}{" "}
                    <span className="font-normal text-muted-foreground">
                      {say("reviewQueue.versionShort", {
                        number: version.number,
                      })}
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {version.decided_at &&
                      formatDistanceToNow(version.decided_at, {
                        addSuffix: true,
                      })}
                    {version.note && ` · “${version.note}”`}
                  </p>
                </div>
                <StatusBadge status={version.status}>
                  {say(
                    version.status === "rejected"
                      ? "reviewQueue.sentBack"
                      : "reviewQueue.approved",
                  )}
                </StatusBadge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardSection>
  );
};
