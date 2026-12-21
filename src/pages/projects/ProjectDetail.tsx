import React from "react";
import { useT, valueText } from "@/i18n";
import { useDates } from "@/i18n/dates";
import { Helmet } from "react-helmet-async";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { StatusBadge } from "@/components/ui/status-badge";
import { FileList, formatBytes } from "@/components/file/FileList";
import { userFullName } from "@/schemas/user";
import { useProjectStore } from "@/store/projectStore";
import { ProjectTasks } from "@/components/task/ProjectTasks";
import { useDmpStore, type DmpRecord } from "@/store/dmpStore";
import { useAuthStore, useCurrentUser } from "@/store/authStore";
import { useDmpLibrary } from "@/hooks/useDmpLibrary";
import { isReviewer } from "@/config/roles";
import { planModeOf, statusLabel } from "@/config/plan-mode";
import { planHome } from "@/routes/planRoutes";

export const ProjectDetail: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const say = useT();
  const navigate = useNavigate();
  const dates = useDates();
  const { projects, files, members, getUser, getResearcherFor } =
    useProjectStore();
  const openDmp = useDmpStore((s) => s.openDmp);
  const library = useDmpLibrary();
  const userId = useAuthStore((s) => s.userId);
  // The committee reads a project; only its researcher works on it.
  const reviewer = isReviewer(useCurrentUser()?.role);

  const project = projects.find((p) => p.project_id === projectId);

  if (!project) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-medium">{say("project.notFound")}</p>
        <Button variant="outline" asChild>
          <Link to="/projects">{say("project.back")}</Link>
        </Button>
      </div>
    );
  }

  const id = project.project_id as string;
  const proposal = files.find((f) => f.file_id === project.proposal_file_id);
  const supersededProposals = files.filter(
    (f) => f.project_id === id && f.purpose === "proposal" && f.superseded_at,
  );
  const projectMembers = members.filter((m) => m.project_id === id);
  const researcher = getResearcherFor(id);
  const plans = library
    .filter((d) => d.project_id === id)
    .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());

  const openPlan = (plan: DmpRecord) => {
    // Same rule as My DMPs: drafts open in the editor, the rest on Status.
    const opened = openDmp(plan.dmp_id) ?? plan;
    navigate(planHome(opened));
  };

  return (
    <>
      <Helmet>
        <title>{project.project_name} | DMP-Researcher</title>
      </Helmet>

      <div className="space-y-8">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-3 -ml-2"
            onClick={() => navigate("/projects")}
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            {say("nav.projects")}
          </Button>

          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {project.project_name}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {project.description || say("dmpCard.noDescription")}
              </p>
              {reviewer && researcher && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {say("project.researcher", {
                    name: userFullName(researcher),
                    email: researcher.email,
                  })}
                </p>
              )}
            </div>
            <StatusBadge status={project.status}>
              {valueText("project.status", project.status, say)}
            </StatusBadge>
          </div>
        </div>
        <ProjectTasks projectId={id} readOnly={reviewer} />
        <div className="grid gap-4 *:min-w-0 md:grid-cols-2">
          <section className="rounded-lg border bg-card p-5">
            <h2 className="font-semibold">{say("project.proposal")}</h2>
            {proposal ? (
              <>
                <div className="mt-3 flex items-center gap-3">
                  <FileText className="h-8 w-8 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {proposal.filename}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(proposal.metadata?.byte_size, say)} ·{" "}
                      {dates.date(proposal.uploaded_at, "date")}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {supersededProposals.length > 0
                    ? say(
                        supersededProposals.length === 1
                          ? "project.earlierProposals.one"
                          : "project.earlierProposals.other",
                        { count: supersededProposals.length },
                      )
                    : reviewer
                      ? say("project.draftedFrom")
                      : say("project.oneProposal")}
                </p>
                {!reviewer && (
                  <Button
                    className="mt-2"
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/upload?project=${id}`)}
                  >
                    {say("project.replaceProposal")}
                  </Button>
                )}
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  {say(
                    reviewer
                      ? "project.noProposalYet"
                      : "project.noProposalYetOwn",
                  )}
                </p>
                {!reviewer && (
                  <Button
                    className="mt-3"
                    size="sm"
                    onClick={() => navigate(`/upload?project=${id}`)}
                  >
                    {say("dash.uploadProposal")}
                  </Button>
                )}
              </>
            )}
          </section>

          <section className="rounded-lg border bg-card p-5">
            <h2 className="font-semibold">
              {say(
                plans.length > 1 ? "project.plans.other" : "project.plans.one",
              )}
            </h2>
            {plans.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {plans.map((plan) => {
                  const pending = plan.versions.find(
                    (v) => v.status === "pending",
                  );
                  return (
                    <li
                      key={plan.dmp_id}
                      className="flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-medium">
                          {plan.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={plan.status}>
                            {statusLabel(
                              plan.status,
                              planModeOf(plan, projects),
                            )}
                          </StatusBadge>
                          {plan.active_version !== undefined && (
                            <Chip variant="neutral">
                              {say("project.planInForce", {
                                number: plan.active_version,
                              })}
                            </Chip>
                          )}
                          {pending && plan.active_version !== undefined && (
                            <Chip variant="warn">
                              {say("project.planWaiting", {
                                number: pending.number,
                              })}
                            </Chip>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {say("dmpCard.updated", {
                            when: dates.ago(plan.updated_at),
                          })}
                        </p>
                      </div>
                      {reviewer ? (
                        <Button
                          size="sm"
                          variant={pending ? "default" : "outline"}
                          asChild
                        >
                          <Link to={`/review/${plan.dmp_id}`}>
                            {say(
                              pending
                                ? "reviewQueue.review"
                                : "reviewQueue.view",
                            )}
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openPlan(plan)}
                        >
                          {say("task.open")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : reviewer ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {say("project.noPlanReviewer")}
              </p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  {say("project.noPlan")}
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  variant="ai"
                  onClick={() => navigate(`/upload?project=${id}`)}
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  {say("project.generate")}
                </Button>
              </>
            )}
          </section>
        </div>

        <FileList projectId={id} readOnly={reviewer} />

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{say("project.team")}</h2>
          <ul className="space-y-2">
            {projectMembers.map((member) => {
              const user = getUser(member.user_id);
              return (
                <li
                  key={`${member.project_id}-${member.user_id}`}
                  className="flex items-center justify-between rounded-lg border bg-card p-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {user ? userFullName(user) : member.user_id}
                      {member.user_id === userId && (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          {say("project.you")}
                        </span>
                      )}
                    </p>
                    {user?.email && (
                      <p className="text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    )}
                  </div>
                  <Chip variant="neutral">
                    {valueText("project.role", member.project_role, say)}
                  </Chip>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
};
