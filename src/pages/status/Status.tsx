import React from "react";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { reportAiError, syncQuota } from "@/store/aiErrors";
import { useChangeLabel, useChangeText } from "@/hooks/useChangeText";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  ListChecks,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExportPanel } from "@/components/dmp/ExportPanel";
import { RdmSyncPanel } from "@/components/dmp/RdmSyncPanel";
import { EditApprovedPlan } from "@/components/dmp/EditApprovedPlan";
import { VersionHistory } from "@/components/dmp/VersionHistory";
import { ReopenTasksPrompt } from "@/components/task/ReopenTasksPrompt";
import { BackLink } from "@/components/ui/back-link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AiProgress } from "@/components/ui/ai-progress";
import { estimateCost } from "@/api/aiApi";
import { draftTasks } from "@/api/aiResults";
import { totalTokens } from "@/api/aiContract";
import { aboutPlan, outputsInForce, useDmpStore } from "@/store/dmpStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";
import { activation, isActive } from "@/config/plan-mode";
import { useOpenPlanMode } from "@/hooks/usePlanMode";
import { usePlanPath, useRoutePlanId } from "@/routes/planRoutes";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { translate, useT, type MessageKey } from "@/i18n";

const TRACKER_STAGES: MessageKey[] = [
  "statusPage.stage.submitted",
  "statusPage.stage.underReview",
  "statusPage.stage.decision",
];
/** Independent plans never queue for anyone, so they have no review step. */
const SELF_STAGES: MessageKey[] = [
  "statusPage.stage.drafted",
  "statusPage.stage.finalized",
];

// Real phases, each advanced when its request finishes.
const GENERATE_STEPS: MessageKey[] = [
  "statusPage.step.drafting",
  "statusPage.step.saving",
];

export const Status: React.FC = () => {
  const plan = usePlanPath();
  const dmpId = useRoutePlanId();
  const changeText = useChangeText();
  const changeLabel = useChangeLabel();
  const navigate = useNavigate();
  const say = useT();
  const { status, tasksGenerated, finalize, markTasksGenerated } =
    useDmpStore();
  const hasTokensFor = useQuotaStore((s) => s.hasTokensFor);
  const tokensLeft = useQuotaStore((s) => s.tokensLeft);
  const addGeneratedTasks = useTaskStore((s) => s.addGeneratedTasks);
  const toast = useToastStore((s) => s.toast);

  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const dmps = useDmpStore((s) => s.dmps);
  const record = dmps.find((d) => d.dmp_id === dmpId);
  // Who approved the version in force, as recorded when they did.
  const decider = record?.versions.find(
    (v) => v.number === record.active_version,
  )?.approver;
  // A revision, as opposed to the first submission: something is already live.
  const revision =
    record?.active_version !== undefined
      ? record.versions.find((v) => v.status === "pending")
      : undefined;
  // A first submission the committee handed back: the plan is a draft again.
  const returned =
    status === "draft"
      ? [...(record?.versions ?? [])]
          .reverse()
          .find((v) => v.status === "rejected")
      : undefined;
  // Task generation runs for one plan. This screen stays mounted when the
  // URL moves to another plan's status, so the run shows only on its own.
  const [generation, setGeneration] = React.useState<{
    dmpId: string;
    step: number;
  } | null>(null);
  const generating = generation !== null && generation.dmpId === dmpId;
  const step = generating ? generation.step : 0;
  // The plan this screen shows now, for work that finishes later.
  const shownPlan = React.useRef(dmpId);
  shownPlan.current = dmpId;
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Tasks execute the approved plan: its outputs, never edits still
  // waiting to be saved or decided. The server drafts from that version.
  const outputs = outputsInForce(record);
  const cost = estimateCost.generateTasks(outputs.length);
  const mode = useOpenPlanMode();
  const route = activation(mode);
  const stages = route.reviewed ? TRACKER_STAGES : SELF_STAGES;
  // Everything below asks whether the plan is active, not who made it so.
  const isApproved = isActive(status);
  const stageIndex = isApproved ? stages.length - 1 : route.reviewed ? 1 : 0;

  const runGeneration = async () => {
    // The plan on screen when asked: everything below is for it, even if
    // the person moves to another plan before it finishes.
    const forPlan = dmpId;
    if (!forPlan) {
      toast({
        title: { key: "statusPage.openPlanFirst" },
        variant: "destructive",
      });
      return;
    }
    // Whose run this is, from the moment it's asked for: once someone else
    // signs in, it stops quietly. Nothing saved in their name, no notice,
    // no error and no quota refresh for them (Phase 7).
    const session = currentSession();
    const stale = () => !isCurrentSession(session);
    const atStep = (n: number) =>
      setGeneration((g) => (g?.dmpId === forPlan ? { ...g, step: n } : g));
    setGeneration({ dmpId: forPlan, step: 0 });
    try {
      // Drafted by the server from the version in force, then saved.
      const { tasks, result } = await draftTasks(forPlan, {
        datasetIds: outputs.map((d) => d.dataset_id as string),
      });
      if (stale()) return;
      if (tasks.length === 0) {
        toast({
          title: { key: "statusPage.noTasksBack" },
          description: { key: "statusPage.noTasksBackHint" },
          variant: "destructive",
        });
        return;
      }
      atStep(1);
      if (!(await addGeneratedTasks(forPlan, tasks))) return;
      markTasksGenerated(forPlan);
      toast({
        title: aboutPlan(
          translate("statusPage.tasksGenerated", { count: tasks.length }),
          forPlan,
        ),
        description: {
          key: "statusPage.tokensUsed",
          vars: { tokens: totalTokens(result.usage).toLocaleString() },
        },
      });
      // The tasks belong to the plan they were made for, wherever the person
      // is now; only take them to the board if they're still on that plan.
      if (mounted.current && shownPlan.current === forPlan) navigate("/tasks");
    } catch (err) {
      if (stale()) return;
      reportAiError(err, {
        title: "statusPage.generateFailed",
        retry: runGeneration,
      });
    } finally {
      // Only this run's own indicator ends, whoever is signed in now.
      setGeneration((g) => (g?.dmpId === forPlan ? null : g));
      if (!stale()) syncQuota();
    }
  };

  // The server creates a plan's first tasks when it comes into force; ask it
  // whether this plan has any rather than remembering it here.
  const loadTasks = useTaskStore((s) => s.loadForPlans);
  const planHasTasks = useTaskStore((s) =>
    s.tasks.some((t) => t.dmp_id === dmpId),
  );
  React.useEffect(() => {
    if (dmpId && isApproved)
      void loadTasks([dmpId]).catch(() => undefined);
  }, [dmpId, isApproved, loadTasks]);
  React.useEffect(() => {
    if (planHasTasks && dmpId) markTasksGenerated(dmpId);
  }, [planHasTasks, dmpId, markTasksGenerated]);

  if (returned) {
    return (
      <>
        <Helmet>
          <title>{say("statusPage.pageTitle")}</title>
        </Helmet>
        <div className="mx-auto max-w-xl space-y-6 py-10">
          <BackLink to="/dmps">{say("dmp.myDmps")}</BackLink>
          <div className="text-center">
            <Undo2 className="mx-auto h-8 w-8 text-warn" />
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              {say("statusPage.sentBack")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {returned.approver
                ? say("statusPage.returnedBy", {
                    who: `${returned.approver.name} (${returned.approver.position})`,
                    number: returned.number,
                  })
                : say("statusPage.returnedByCommittee", {
                    number: returned.number,
                  })}
            </p>
          </div>
          {returned.note && (
            <blockquote className="rounded-lg border border-warn/40 bg-warn-subtle/40 p-4 text-sm">
              “{returned.note}”
            </blockquote>
          )}
          <div className="flex justify-center gap-2">
            <Button asChild>
              <Link to={plan.edit()}>{say("statusPage.openDraft")}</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/">{say("dmp.backHome")}</Link>
            </Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>{say("statusPage.pageTitle")}</title>
      </Helmet>

      <div className="mx-auto max-w-xl space-y-6 py-10">
        <BackLink to="/dmps">{say("dmp.myDmps")}</BackLink>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            {isApproved
              ? route.activeLabel
              : route.reviewed
                ? say("statusPage.pendingReview")
                : say("statusPage.readyToFinalize")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isApproved
              ? route.by === "self"
                ? say("statusPage.approvedBySelf")
                : decider
                  ? say("statusPage.approvedBy", {
                      name: decider.name,
                      position: decider.position,
                    })
                  : say("statusPage.approvedByCommittee")
              : route.reviewed
                ? say("statusPage.willNotify")
                : say("statusPage.noCommittee")}
          </p>
        </div>

        {revision && (
          <div className="rounded-lg border bg-card p-5 text-left">
            <h2 className="text-sm font-semibold">
              {say("statusPage.revisionWaiting", { number: revision.number })}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {say("statusPage.revisionMeanwhile", {
                number: record?.active_version ?? "",
              })}
            </p>

            <ul className="mt-3 space-y-1.5">
              {revision.changes.map((change) => (
                <li key={change.path} className="text-xs">
                  <span className="font-medium">{changeLabel(change)}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {changeText(change)}
                  </span>
                </li>
              ))}
            </ul>

            {route.by === "self" ? (
              <Button
                className="mt-4"
                size="sm"
                onClick={async () => {
                  if (await finalize(dmpId))
                    toast({
                      title: aboutPlan(
                        translate("statusPage.versionInForce", {
                          number: revision.number,
                        }),
                        dmpId,
                      ),
                    });
                }}
              >
                {say("statusPage.finalizeVersion", { number: revision.number })}
              </Button>
            ) : (
              <p className="mt-4 text-xs text-muted-foreground">
                {say("statusPage.committeeHasIt")}
              </p>
            )}
          </div>
        )}

        <div className="rounded-lg border bg-card p-6">
          <ol className="flex items-center justify-between">
            {stages.map((stage, i) => {
              const state =
                i < stageIndex
                  ? "done"
                  : i === stageIndex
                    ? "active"
                    : "upcoming";
              const isDecisionDone = isApproved && i === stageIndex;
              return (
                <li
                  key={stage}
                  className="flex flex-1 flex-col items-center gap-2 text-center"
                >
                  <div className="flex w-full items-center">
                    {i > 0 && (
                      <div
                        className={cn(
                          "h-px flex-1",
                          state === "upcoming" ? "bg-border" : "bg-ok",
                        )}
                      />
                    )}
                    {(state === "done" || isDecisionDone) && (
                      <CheckCircle2 className="h-6 w-6 shrink-0 text-ok" />
                    )}
                    {state === "active" && !isDecisionDone && (
                      <Clock className="h-6 w-6 shrink-0 text-primary" />
                    )}
                    {state === "upcoming" && (
                      <Circle className="h-6 w-6 shrink-0 text-muted-foreground" />
                    )}
                    {i < stages.length - 1 && (
                      <div
                        className={cn(
                          "h-px flex-1",
                          i < stageIndex ? "bg-ok" : "bg-border",
                        )}
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      state === "upcoming" && "text-muted-foreground",
                    )}
                  >
                    {say(stage)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {isApproved ? (
          <div className="rounded-lg border bg-card p-6 text-center">
            {generating ? (
              <>
                <div className="mb-4 flex items-center justify-center gap-2 text-sm font-medium text-ai">
                  <Sparkles className="h-4 w-4" />
                  {say("statusPage.generating")}
                </div>
                <AiProgress
                  steps={GENERATE_STEPS.map((step) => say(step))}
                  activeIndex={step}
                  className="mx-auto max-w-xs text-left"
                />
              </>
            ) : tasksGenerated ? (
              <>
                <ListChecks className="mx-auto h-8 w-8 text-ok" />
                <p className="mt-2 font-medium">
                  {say("statusPage.tasksCreated")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {say("statusPage.tasksCreatedHint")}
                </p>
                <Button className="mt-4" variant="outline" asChild>
                  <Link to="/tasks">{say("statusPage.viewTasks")}</Link>
                </Button>
              </>
            ) : (
              <>
                <p className="font-medium">
                  {say("statusPage.breakIntoTasks")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {say(
                    outputs.length === 1
                      ? "statusPage.breakIntoTasksHint.one"
                      : "statusPage.breakIntoTasksHint.other",
                    { count: outputs.length },
                  )}
                </p>
                <Button
                  className="mt-4"
                  variant="ai"
                  disabled={outputs.length === 0 || !hasTokensFor(cost)}
                  onClick={() => setConfirmOpen(true)}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {say("statusPage.generateTasks")}
                </Button>
                {!hasTokensFor(cost) && (
                  <p className="mt-2 text-xs text-warn">
                    {say("statusPage.needsTokens", {
                      cost: cost.toLocaleString(),
                      left: formatTokensLeft(tokensLeft()),
                    })}
                  </p>
                )}
              </>
            )}
          </div>
        ) : route.by === "self" ? (
          // Nobody else to wait for: the researcher signs their own plan off.
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground">
              {say("statusPage.finalizeNote")}
            </p>
            <Button
              className="mt-2"
              size="sm"
              onClick={async () => {
                if (await finalize(dmpId))
                  toast({
                    title: aboutPlan(translate("statusPage.planFinalized"), dmpId),
                  });
              }}
            >
              {route.action}
            </Button>
          </div>
        ) : (
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground">
              {say("statusPage.nothingToDo")}
            </p>
          </div>
        )}

        {isApproved && record?.active_version !== undefined && (
          <EditApprovedPlan
            activeVersion={record.active_version}
            bySelf={route.by === "self"}
          />
        )}

        <ReopenTasksPrompt />

        <VersionHistory />

        <ExportPanel />

        {dmpId && <RdmSyncPanel dmpId={dmpId} />}

        <div className="text-center">
          <Button variant="outline" asChild>
            <Link to="/">{say("dmp.backHome")}</Link>
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={say("statusPage.confirmTitle")}
        description={say(
          outputs.length === 1
            ? "statusPage.confirmBody.one"
            : "statusPage.confirmBody.other",
          {
            cost: cost.toLocaleString(),
            left: formatTokensLeft(tokensLeft()),
            count: outputs.length,
          },
        )}
        confirmLabel={say("statusPage.generateTasks")}
        cancelLabel={say("dmp.cancel")}
        confirmVariant="ai"
        onConfirm={runGeneration}
      />
    </>
  );
};
