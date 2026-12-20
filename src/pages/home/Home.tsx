import React from "react";
import { useDates } from "@/i18n/dates";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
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
import { useT, type MessageKey } from "@/i18n";

type Say = ReturnType<typeof useT>;

const greeting = (hour: number): MessageKey =>
  hour < 12 ? "dash.morning" : hour < 18 ? "dash.afternoon" : "dash.evening";

/** "1 in review · 1 approved · 1 draft", leaving out what there's none of. */
const joinCounts = (parts: [number, MessageKey][], say: Say) =>
  parts
    .filter(([n]) => n > 0)
    .map(([n, label]) => say(label, { count: n }))
    .join(say("dash.countSep"));

/**
 * First visit: nothing to report yet, so the page explains the flow instead.
 * Once there's a plan in the library the dashboard takes over.
 */
const Welcome: React.FC = () => {
  const navigate = useNavigate();
  const say = useT();

  return (
    <div className="mx-auto max-w-3xl space-y-10 py-8">
      <div className="space-y-3 text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          {say("welcome.heading")}
        </h1>
        <p className="mx-auto max-w-xl text-muted-foreground">
          {say("welcome.body")}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <Button size="lg" onClick={() => navigate("/upload")}>
          {say("welcome.createFirst")}
        </Button>
        {/* No sample plan exists on the server yet. */}
        <p className="text-sm text-muted-foreground">
          {say("welcome.noSample")}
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
  const say = useT();
  const plan = usePlanPath();
  const user = useCurrentUser();
  // The plan last opened in this browser (kept across reloads), with the
  // editor's live draft over it when it's the plan open in this tab.
  const lastActiveDmpId = useDmpStore((s) => s.lastActiveDmpId);
  const lastActive = useDmpLibrary().find((d) => d.dmp_id === lastActiveDmpId);
  const quota = useQuotaStore((s) => s.quota);
  const tokensLeft = useQuotaStore((s) => s.tokensLeft());

  const now = new Date();
  const dates = useDates();
  // A draft still being written is the most likely thing to pick back up.
  const openDraft =
    lastActive?.status === "draft" && draftHasContent(lastActive.draft)
      ? lastActive.draft
      : undefined;

  const summary = [
    data.dueThisWeek.length > 0 &&
      say(
        data.dueThisWeek.length === 1
          ? "dash.dueThisWeek.one"
          : "dash.dueThisWeek.other",
        { count: data.dueThisWeek.length },
      ),
    data.overdue.length > 0 &&
      say("dash.overdueTasks", { count: data.overdue.length }),
    data.waitingOnCommittee > 0 &&
      say(
        data.waitingOnCommittee === 1
          ? "dash.waitingApproval.one"
          : "dash.waitingApproval.other",
        { count: data.waitingOnCommittee },
      ),
  ].filter(Boolean) as string[];

  const summaryText =
    summary.length === 0
      ? say("dash.nothingUrgent")
      : say("dash.youHave", {
          list:
            summary.length === 1
              ? summary[0]
              : `${summary.slice(0, -1).join(say("dash.listSep"))}${say("dash.listAnd")}${summary[summary.length - 1]}`,
        });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {say(greeting(now.getHours()))}
            {user ? say("dash.toName", { name: user.name }) : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{summaryText}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {dates.date(now, "weekdayLong")}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => navigate("/upload")}>
          <Upload className="mr-2 h-4 w-4" />
          {say("dash.uploadProposal")}
        </Button>
        {openDraft ? (
          <Button onClick={() => navigate(plan.edit())}>
            <PenLine className="mr-2 h-4 w-4" />
            {say("dash.continue", {
              title: openDraft.title?.trim() || say("dash.untitled"),
            })}
          </Button>
        ) : (
          <Button onClick={() => navigate("/tasks")}>
            <ListChecks className="mr-2 h-4 w-4" />
            {say("dash.openTasksButton")}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={say("dmp.myDmps")}
          value={data.library.length}
          icon={FileText}
          to="/dmps"
          footer={
            joinCounts(
              [
                [data.planCounts.pending, "dash.inReview"],
                [data.planCounts.approved, "dash.approved"],
                [data.planCounts.draft, "dash.draft"],
              ],
              say,
            ) || say("dash.noPlans")
          }
        />
        <StatCard
          label={say("dash.openTasks")}
          value={data.openTasks.length}
          icon={ListChecks}
          to="/tasks"
          footer={
            data.openTasks.length === 0
              ? say("dash.nothingOpen")
              : joinCounts(
                  [
                    [data.inProgressCount, "dash.inProgress"],
                    [data.openTasks.length - data.inProgressCount, "dash.toDo"],
                  ],
                  say,
                )
          }
        />
        <StatCard
          label={say("dash.dueWeek")}
          value={data.dueThisWeek.length}
          icon={CalendarClock}
          to="/tasks"
          footer={[
            data.overdue.length > 0 &&
              say("dash.overdue", { count: data.overdue.length }),
            data.nextDue
              ? say("dash.nextDue", {
                  date: dates.date(
                    toLocalDay(data.nextDue.task.end_date as Date),
                    "weekdayShort",
                  ),
                })
              : say("dash.nothingDue"),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        <StatCard
          label={say("dash.aiTokens")}
          value={formatTokensLeft(tokensLeft)}
          icon={Sparkles}
          iconClassName="border-ai/30 bg-ai-subtle text-ai"
          to="/upload"
          footer={
            !quota
              ? say("dash.loading")
              : quota.limit === 0
                ? say("dash.usedNoLimit", { used: quota.used.toLocaleString() })
                : say("dash.leftOf", { limit: quota.limit.toLocaleString() })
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
  const say = useT();

  return (
    <>
      <Helmet>
        <title>{say("dash.pageTitle")}</title>
      </Helmet>
      {data.library.length > 0 ? <Dashboard data={data} /> : <Welcome />}
    </>
  );
};
