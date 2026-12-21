import React from "react";
import { translate as tr } from "@/i18n";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, AlertTriangle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DmpReview } from "@/components/dmp/DmpReview";
import { ReadyChecklist } from "@/components/dmp/ReadyChecklist";
import { DccSummary } from "@/components/dcc/DccSummary";
import { useDmpReadiness } from "@/hooks/useDmpReadiness";
import { aboutPlan, isOnPlan, useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { activation, planStepIndex, planSteps } from "@/config/plan-mode";
import { useOpenPlanMode } from "@/hooks/usePlanMode";
import { usePlanPath, useRoutePlanId } from "@/routes/planRoutes";

export const ReviewSubmit: React.FC = () => {
  const navigate = useNavigate();
  const plan = usePlanPath();
  const dmpId = useRoutePlanId();
  const draft = useDmpStore((s) => s.draft);
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const submitForApproval = useDmpStore((s) => s.submitForApproval);
  const finalize = useDmpStore((s) => s.finalize);
  const mode = useOpenPlanMode();
  const route = activation(mode);
  const status = useDmpStore((s) => s.status);
  const toast = useToastStore((s) => s.toast);
  const { checklistItems, canSubmit, unmetItems } = useDmpReadiness();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  // The server takes a plan's first submission once. After that, changes
  // go through revisions from the editor, which need a version in force.
  const versions = useDmpStore(
    (s) => s.dmps.find((d) => d.dmp_id === s.openDmpId)?.versions,
  );
  const submitted = (versions?.length ?? 0) > 0;
  // Every version sent back and none in force: the server has no way to take
  // the plan again yet (submit says already_submitted, revisions say
  // plan_not_in_force), so nothing here offers to.
  const stuck =
    submitted &&
    !versions?.some((v) => v.status === "approved" || v.status === "pending");

  const goToSection = (section: string, field?: string) =>
    navigate(plan.edit(section, field));

  if (!draft.title && !draft.description) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-medium">{tr("review.nothing")}</p>
        <p className="text-sm text-muted-foreground">
          {tr("review.startFirst")}
        </p>
        <Button onClick={() => navigate("/upload")}>{tr("review.startDmp")}</Button>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-medium">
          {stuck
            ? tr("review.stuck")
            : tr("review.alreadySubmitted")}
        </p>
        <p className="max-w-md text-sm text-muted-foreground">
          {stuck
            ? tr("review.stuckBody")
            : tr("review.submittedBody")}
        </p>
        <Button onClick={() => navigate(plan.edit())}>
          {tr("review.backToEditor")}
        </Button>
      </div>
    );
  }

  // The only confirmation in the whole authoring flow — fields are edited
  // freely, and the plan is confirmed once here. Which transition it runs is
  // the project's mode; where it lands — an active plan — is the same either way.
  const handleSubmit = async () => {
    if (!canSubmit) return;
    setConfirmOpen(false);
    // The server checks the plan again and may refuse; the store says why.
    const ok =
      route.by === "self" ? await finalize(dmpId) : await submitForApproval(dmpId);
    if (!ok) return;
    toast({
      title: aboutPlan(
        route.by === "self" ? tr("review.finalized") : tr("review.submitted"),
        dmpId,
      ),
    });
    // Moved to another plan meanwhile: not taken back to this one.
    if (isOnPlan(dmpId)) navigate(plan.to("status"));
  };

  return (
    <>
      <Helmet>
        <title>{tr("review.pageTitle")}</title>
      </Helmet>

      <div className="space-y-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Stepper
            steps={planSteps(mode)}
            activeIndex={planStepIndex(status, true)}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(plan.edit())}
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            {tr("review.backToEditing")}
          </Button>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {tr("editor.reviewSubmit")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr("review.intro")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <DmpReview onEditSection={goToSection} />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <ReadyChecklist items={checklistItems} onNavigate={goToSection} />
            {openDmpId && <DccSummary dmpId={openDmpId} variant="review" />}

            {canSubmit ? (
              <>
                <Button className="w-full" onClick={() => setConfirmOpen(true)}>
                  <Send className="mr-2 h-4 w-4" />
                  {route.action}
                </Button>
                <p className="text-xs text-muted-foreground">
                  {route.by === "self"
                    ? tr("review.selfNote")
                    : tr("review.committeeNote")}
                </p>
              </>
            ) : (
              <div className="rounded-lg border border-warn/40 bg-warn-subtle/40 p-4">
                <p className="flex items-center gap-1.5 text-sm font-medium text-warn">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {tr("review.notReady")}
                </p>
                {/* No list here: the checklist above names them, by section. */}
                <Button
                  className="mt-3 w-full"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    goToSection(
                      unmetItems[0]?.section ?? "general",
                      unmetItems[0]?.fieldId,
                    )
                  }
                >
                  {tr("review.goFix")}
                </Button>
              </div>
            )}
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          route.by === "self"
            ? tr("review.confirmFinalize")
            : tr("review.confirmSubmit")
        }
        description={
          route.by === "self"
            ? tr("review.finalizeBody")
            : tr("review.submitBody")
        }
        confirmLabel={route.action}
        cancelLabel={tr("review.keepReviewing")}
        onConfirm={handleSubmit}
      />
    </>
  );
};
