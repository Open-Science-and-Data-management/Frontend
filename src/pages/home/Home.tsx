import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import {
  CalendarClock,
  FileText,
  ListChecks,
  PenLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuotaIndicator } from "@/components/ui/quota-indicator";
import {
  HowItWorksSteps,
  WhatToPrepare,
} from "@/components/onboarding/HowItWorks";
import { StatCard } from "@/components/dashboard/StatCard";
import { UpcomingTasks } from "@/components/dashboard/UpcomingTasks";
import { PlanApprovals } from "@/components/dashboard/PlanApprovals";
import { ProjectProgressList } from "@/components/dashboard/ProjectProgressList";
import { useResearcherDashboard } from "@/hooks/useResearcherDashboard";
import { useDmpLibrary } from "@/hooks/useDmpLibrary";
import { draftHasContent, useDmpStore } from "@/store/dmpStore";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { useCurrentUser } from "@/store/authStore";
import { toLocalDay } from "@/utils/calendarDate";
import { usePlanPath } from "@/routes/planRoutes";

const greeting = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** "1 in review · 1 approved · 1 draft", leaving out what there's none of. */
const joinCounts = (parts: [number, string][]) =>
  parts
    .filter(([n]) => n > 0)
    .map(([n, label]) => `${n} ${label}`)
    .join(" · ");

/**
 * First visit: nothing to report yet, so the page explains the flow instead.
 * Once there's a plan in the library the dashboard takes over.
 */
const Welcome: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-3xl space-y-10 py-8">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          Turn your research proposal into a Data Management Plan
        </h1>
        <p className="mx-auto max-w-xl text-muted-foreground">
          AI drafts a FAIRer maDMP-compliant plan from your proposal. You check
          and confirm every field, and your committee makes the decision. AI
          never approves anything.
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <Button size="lg" onClick={() => navigate("/upload")}>
          Create your first DMP
        </Button>
        {/* No sample plan exists on the server yet. */}
        <p className="text-sm text-muted-foreground">
          A sample DMP walkthrough isn't available yet.
        </p>
      </div>

      <HowItWorksSteps />

      <WhatToPrepare aside={<QuotaIndicator />} />
    </div>
  );
};

/** The researcher's day: what's due, what's with the committee, how far along. */
const Dashboard: React.FC<{
  data: ReturnType<typeof useResearcherDashboard>;
}> = ({ data }) => {
  const navigate = useNavigate();
  const plan = usePlanPath();
  const user = useCurrentUser();
  // The plan last opened in this browser (kept across reloads), with the
  // editor's live draft over it when it's the plan open in this tab.
  const lastActiveDmpId = useDmpStore((s) => s.lastActiveDmpId);
  const lastActive = useDmpLibrary().find((d) => d.dmp_id === lastActiveDmpId);
  const quota = useQuotaStore((s) => s.quota);
  const tokensLeft = useQuotaStore((s) => s.tokensLeft());

  const now = new Date();
  // A draft still being written is the most likely thing to pick back up.
  const openDraft =
    lastActive?.status === "draft" && draftHasContent(lastActive.draft)
      ? lastActive.draft
      : undefined;

  const summary = [
    data.dueThisWeek.length > 0 &&
      `${plural(data.dueThisWeek.length, "task")} due this week`,
    data.overdue.length > 0 && `${data.overdue.length} overdue`,
    data.waitingOnCommittee > 0 &&
      `${plural(data.waitingOnCommittee, "plan")} waiting on committee approval`,
  ].filter(Boolean) as string[];

  const summaryText =
    summary.length === 0
      ? "Nothing urgent. You're all caught up."
      : `You have ${
          summary.length === 1
            ? summary[0]
            : `${summary.slice(0, -1).join(", ")} and ${summary[summary.length - 1]}`
        }.`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting(now.getHours())}
            {user ? `, ${user.name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{summaryText}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {format(now, "EEEE, MMMM d")}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => navigate("/upload")}>
          <Upload className="mr-2 h-4 w-4" />
          Upload proposal
        </Button>
        {openDraft ? (
          <Button onClick={() => navigate(plan.edit())}>
            <PenLine className="mr-2 h-4 w-4" />
            Continue “{openDraft.title?.trim() || "Untitled DMP"}”
          </Button>
        ) : (
          <Button onClick={() => navigate("/tasks")}>
            <ListChecks className="mr-2 h-4 w-4" />
            Open my tasks
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="My DMPs"
          value={data.library.length}
          icon={FileText}
          to="/dmps"
          footer={
            joinCounts([
              [data.planCounts.pending, "in review"],
              [data.planCounts.approved, "approved"],
              [data.planCounts.draft, "draft"],
            ]) || "No plans yet"
          }
        />
        <StatCard
          label="Open tasks"
          value={data.openTasks.length}
          icon={ListChecks}
          to="/tasks"
          footer={
            data.openTasks.length === 0
              ? "Nothing open"
              : joinCounts([
                  [data.inProgressCount, "in progress"],
                  [data.openTasks.length - data.inProgressCount, "to do"],
                ])
          }
        />
        <StatCard
          label="Due this week"
          value={data.dueThisWeek.length}
          icon={CalendarClock}
          to="/tasks"
          footer={[
            data.overdue.length > 0 && `${data.overdue.length} overdue`,
            data.nextDue
              ? `Next due: ${format(toLocalDay(data.nextDue.task.end_date as Date), "EEE, MMM d")}`
              : "Nothing due soon",
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        <StatCard
          label="AI tokens"
          value={formatTokensLeft(tokensLeft)}
          icon={Sparkles}
          iconClassName="border-ai/30 bg-ai-subtle text-ai"
          to="/upload"
          footer={
            !quota
              ? "Loading…"
              : quota.limit === 0
                ? `${quota.used.toLocaleString()} used, no limit`
                : `left of ${quota.limit.toLocaleString()}`
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <UpcomingTasks items={data.upcoming} />
          <PlanApprovals items={data.approvals} />
        </div>
        <div className="min-w-0 space-y-6">
          <ProjectProgressList items={data.progress} />
        </div>
      </div>
    </div>
  );
};

export const Home: React.FC = () => {
  const data = useResearcherDashboard();

  return (
    <>
      <Helmet>
        <title>Dashboard | DMP-Researcher</title>
      </Helmet>
      {data.library.length > 0 ? <Dashboard data={data} /> : <Welcome />}
    </>
  );
};
