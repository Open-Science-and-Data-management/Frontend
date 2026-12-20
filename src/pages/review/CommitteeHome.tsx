import React from "react";
import { useDates } from "@/i18n/dates";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  Hourglass,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/StatCard";
import { AwaitingReviewList } from "@/components/dashboard/AwaitingReviewList";
import { RecentDecisions } from "@/components/dashboard/RecentDecisions";
import { ProjectProgressList } from "@/components/dashboard/ProjectProgressList";
import { useCommitteeDashboard } from "@/hooks/useCommitteeDashboard";
import { useCurrentUser } from "@/store/authStore";
import { useT, type MessageKey } from "@/i18n";

const greeting = (hour: number): MessageKey =>
  hour < 12 ? "dash.morning" : hour < 18 ? "dash.afternoon" : "dash.evening";

/** The committee member's day: what's waiting, for how long, and what's moving. */
export const CommitteeHome: React.FC = () => {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const data = useCommitteeDashboard();
  const say = useT();
  const now = new Date();
  const dates = useDates();

  const days = (n: number) =>
    say(n === 1 ? "committee.day.one" : "committee.day.other", { count: n });

  const summary =
    data.waitingCount === 0
      ? say("committee.nothingWaiting")
      : data.waitingCount > 1
        ? data.oldest
          ? say("committee.waitingMany", {
              count: data.waitingCount,
              days: days(data.oldest.daysWaiting),
            })
          : say("committee.waitingManyPlain", { count: data.waitingCount })
        : data.oldest && data.oldest.daysWaiting > 0
          ? say("committee.waitingOneSince", {
              days: days(data.oldest.daysWaiting),
            })
          : say("committee.waitingOne");

  return (
    <>
      <Helmet>
        <title>{say("dash.pageTitle")}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {say(greeting(now.getHours()))}
              {user ? say("dash.toName", { name: user.name }) : ""}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
          </div>
          <p className="text-sm text-muted-foreground">
            {dates.date(now, "weekdayLong")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {/* The queue is oldest-first, so "next" is the longest wait. */}
          <Button
            disabled={!data.oldest}
            onClick={() =>
              data.oldest && navigate(`/review/${data.oldest.plan.dmp_id}`)
            }
          >
            <ClipboardCheck className="mr-2 h-4 w-4" />
            {say("committee.reviewNext")}
          </Button>
          <Button variant="outline" onClick={() => navigate("/projects")}>
            <FolderKanban className="mr-2 h-4 w-4" />
            {say("committee.browseProjects")}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={say("committee.waitingMine")}
            value={data.waitingCount}
            icon={ClipboardCheck}
            to="/review"
            footer={
              data.waitingCount === 0
                ? say("committee.queueEmpty")
                : say("committee.submittedThisWeek", {
                    count: data.submittedThisWeek,
                  })
            }
          />
          <StatCard
            label={say("committee.approvedByYou")}
            value={data.approvedByMe}
            icon={CheckCircle2}
            to="/review"
            footer={
              data.decisionCount === 0
                ? say("committee.noDecisions")
                : say(
                    data.decisionCount === 1
                      ? "committee.ofDecisions.one"
                      : "committee.ofDecisions.other",
                    { count: data.decisionCount, returned: data.returnedByMe },
                  )
            }
          />
          <StatCard
            label={say("committee.longestWaiting")}
            value={
              data.oldest
                ? days(data.oldest.daysWaiting)
                : say("committee.none")
            }
            icon={Hourglass}
            to={data.oldest ? `/review/${data.oldest.plan.dmp_id}` : "/review"}
            footer={
              data.oldest
                ? say("committee.planVersion", {
                    title: data.oldest.plan.title,
                    number: data.oldest.version.number,
                  })
                : say("committee.nothingWaitingShort")
            }
          />
          <StatCard
            label={say("committee.overseeing")}
            value={data.overseenCount}
            icon={ListChecks}
            to="/projects"
            footer={
              data.projectsWithOverdue > 0
                ? say("committee.withOverdue", {
                    count: data.projectsWithOverdue,
                  })
                : say("committee.noOverdue")
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <AwaitingReviewList
              items={data.awaiting}
              total={data.waitingCount}
            />
            <RecentDecisions items={data.decisions} />
          </div>
          <div className="min-w-0 space-y-6">
            <ProjectProgressList
              items={data.progress}
              description={say("dash.progress.committeeHint")}
            />
          </div>
        </div>
      </div>
    </>
  );
};
