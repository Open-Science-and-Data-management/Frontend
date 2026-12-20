import React from "react";
import { formatDistanceToNow } from "date-fns";
import { Database, Users, Calendar } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import type { DmpRecord } from "@/store/dmpStore";
import { useT, type MessageKey } from "@/i18n";

interface DmpListCardProps {
  dmp: DmpRecord;
  projectName?: string;
  isCurrent?: boolean;
  onOpen: (dmp: DmpRecord) => void;
}

const STATUS_HINT: Record<DmpRecord["status"], MessageKey> = {
  draft: "dmpCard.hint.draft",
  pending: "dmpCard.hint.pending",
  approved: "dmpCard.hint.approved",
};

const STATUS_NAME: Record<DmpRecord["status"], MessageKey> = {
  draft: "dmpCard.status.draft",
  pending: "dmpCard.status.pending",
  approved: "dmpCard.status.approved",
};

export const DmpListCard: React.FC<DmpListCardProps> = ({
  dmp,
  projectName,
  isCurrent,
  onOpen,
}) => {
  const say = useT();
  return (
    <button
      type="button"
      onClick={() => onOpen(dmp)}
      className="block w-full rounded-lg border bg-card p-5 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{dmp.title}</p>
            {isCurrent && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {say("dmpCard.openInEditor")}
              </span>
            )}
          </div>
          {projectName && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {projectName}
            </p>
          )}
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {dmp.description || say("dmpCard.noDescription")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge status={dmp.status}>
            {say(STATUS_NAME[dmp.status])}
          </StatusBadge>
          <span className="text-xs text-muted-foreground">
            {say(
              dmp.archived_at
                ? "dmpCard.hint.archived"
                : STATUS_HINT[dmp.status],
            )}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {/* Counts show once the plan's content has been loaded. */}
        {dmp.dataset_count !== undefined && (
          <span className="inline-flex items-center gap-1">
            <Database className="h-3.5 w-3.5" />
            {say(
              dmp.dataset_count === 1
                ? "dmpCard.datasets.one"
                : "dmpCard.datasets.other",
              { count: dmp.dataset_count },
            )}
          </span>
        )}
        {dmp.contributor_count !== undefined && (
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {say(
              dmp.contributor_count === 1
                ? "dmpCard.contributors.one"
                : "dmpCard.contributors.other",
              { count: dmp.contributor_count },
            )}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          {say("dmpCard.updated", {
            when: formatDistanceToNow(dmp.updated_at, { addSuffix: true }),
          })}
        </span>
      </div>
    </button>
  );
};
