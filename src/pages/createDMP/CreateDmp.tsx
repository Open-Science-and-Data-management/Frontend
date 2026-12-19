import React from "react";
import { translate as tr, useLocale } from "@/i18n";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { SectionNav } from "@/components/ui/section-nav";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PlanEditorLayout } from "@/layouts/PlanEditorLayout";
import { GeneralSection } from "@/components/dmp/GeneralSection";
import { EthicalSection } from "@/components/dmp/EthicalSection";
import { SystemInfoSection } from "@/components/dmp/SystemInfoSection";
import { DatasetList } from "@/components/dmp/DatasetList";
import { ContributorList } from "@/components/dmp/ContributorList";
import { CostList } from "@/components/dmp/CostList";
import { ReadyChecklist } from "@/components/dmp/ReadyChecklist";
import { PlanChanges } from "@/components/dmp/PlanChanges";
import { DccSummary } from "@/components/dcc/DccSummary";
import {
  DMP_SECTIONS,
  sectionLabel,
  useDmpReadiness,
  type DmpSection,
} from "@/hooks/useDmpReadiness";
import { aboutPlan, useDmpStore } from "@/store/dmpStore";
import { useStillHere } from "@/hooks/useStillHere";
import { useToastStore } from "@/store/toastStore";
import { isActive, planStepIndex, planSteps } from "@/config/plan-mode";
import { useOpenPlanMode } from "@/hooks/usePlanMode";
import { usePlanPath, useRoutePlanId } from "@/routes/planRoutes";
import { ConflictPanel } from "@/components/dmp/ConflictPanel";

// One list of sections, shared with the readiness checklist.
const SECTIONS = DMP_SECTIONS;
type Section = DmpSection;

const isSection = (value: string | null): value is Section =>
  SECTIONS.includes(value as Section);


export const CreateDmp: React.FC = () => {
  const navigate = useNavigate();
  const plan = usePlanPath();
  const dmpId = useRoutePlanId();
  const [searchParams, setSearchParams] = useSearchParams();
  const { closeDraft } = useDmpStore();
  const markHere = useStillHere();
  const toast = useToastStore((s) => s.toast);
  const status = useDmpStore((s) => s.status);
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const saveState = useDmpStore((s) => s.saveState);
  const hasConflict = useDmpStore((s) => s.conflict !== null);
  const heldBack = useDmpStore((s) => s.heldBack);
  const flushDraft = useDmpStore((s) => s.flushDraft);
  const mode = useOpenPlanMode();
  const [discardOpen, setDiscardOpen] = React.useState(false);

  // The URL owns the active section so Review's per-section Edit links work
  // even when we're already on this route — local state would go stale,
  // since the component doesn't remount on a query-only change.
  const requested = searchParams.get("section");
  const section: Section = isSection(requested) ? requested : "general";
  // `field` names an input to bring into view — set by the readiness list, so
  // a problem three levels deep ends at the input, not the top of a section.
  const setSection = (next: Section, field?: string) =>
    setSearchParams(field ? { section: next, field } : { section: next }, {
      replace: true,
    });
  const field = searchParams.get("field");
  React.useEffect(() => {
    if (!field) return;
    let tries = 0;
    // The section may still be rendering; give it a few frames to appear.
    const find = () => {
      const el = document.getElementById(field);
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        (el as HTMLElement).focus({ preventScroll: true });
        setSearchParams({ section }, { replace: true });
      } else if (tries++ < 10) {
        requestAnimationFrame(find);
      }
    };
    requestAnimationFrame(find);
  }, [field, section, setSearchParams]);

  const { checklistItems, canSubmit, unmetItems } = useDmpReadiness();
  // Once a version is in force, the question stops being "is this ready to
  // submit" and becomes "what does this change about what was agreed".
  const planIsActive = isActive(status);
  // Submitted, not yet decided: Cancel must not withdraw it.
  const awaitingDecision = status === "pending";

  // What each section still needs, so the nav can say so without being opened.
  const outstanding = React.useMemo(() => {
    const counts: Record<string, number> = {};
    unmetItems.forEach((item) => {
      counts[item.section] = (counts[item.section] ?? 0) + 1;
    });
    return counts;
  }, [unmetItems]);

  const locale = useLocale();
  const sectionItems = React.useMemo(
    () =>
      SECTIONS.map((id) => ({
        id,
        label: sectionLabel(id),
        outstanding: outstanding[id] ?? 0,
      })),
    // The labels follow the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outstanding, locale],
  );

  const index = SECTIONS.indexOf(section);
  const previous = index > 0 ? SECTIONS[index - 1] : undefined;
  const next = index < SECTIONS.length - 1 ? SECTIONS[index + 1] : undefined;

  return (
    <>
      <Helmet>
        <title>{tr("editor.pageTitle")}</title>
      </Helmet>

      <div className="space-y-6 py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Stepper
            steps={planSteps(mode)}
            activeIndex={planStepIndex(status)}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <AutosaveIndicator
              state={saveState}
              heldBack={heldBack}
              onRetry={() => void flushDraft(dmpId)}
              waitingOnChoices={hasConflict}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDiscardOpen(true)}
            >
              {tr("editor.cancel")}
            </Button>
          </div>
        </div>

        <ConflictPanel />

        <PlanEditorLayout
          sectionNav={
            <SectionNav
              items={sectionItems}
              activeId={section}
              onSelect={(id) => setSection(id as Section)}
            />
          }
          sectionTabs={
            <SectionNav
              items={sectionItems}
              activeId={section}
              orientation="horizontal"
              onSelect={(id) => setSection(id as Section)}
            />
          }
          rail={
            <>
              <PlanChanges />
              <ReadyChecklist items={checklistItems} onNavigate={setSection} />
              {openDmpId && (
                <DccSummary dmpId={openDmpId} variant="rail" />
              )}
              {!planIsActive && (
                <Button
                  className="w-full"
                  disabled={!canSubmit}
                  onClick={() => navigate(plan.to("review"))}
                >
                  {tr("editor.reviewSubmit")}
                </Button>
              )}
              {!planIsActive && !canSubmit && (
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                  {tr("editor.unlockHint")}
                </p>
              )}
            </>
          }
        >
          {section !== "dataset" && (
            <h1 className="text-2xl font-bold tracking-tight">
              {sectionLabel(section)}
            </h1>
          )}
          {section === "general" && <GeneralSection />}
          {section === "dataset" && <DatasetList />}
          {section === "ethical" && <EthicalSection />}
          {section === "people" && (
            <div className="space-y-8">
              <ContributorList />
              <CostList />
            </div>
          )}
          {section === "system" && <SystemInfoSection />}

          {/* Finishing a section leaves you at the bottom of it — the way on
              should be here, not back at the top of the page. */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex items-center gap-3">
              {previous ? (
                <Button variant="outline" onClick={() => setSection(previous)}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  {sectionLabel(previous)}
                </Button>
              ) : (
                <span />
              )}
              <span className="text-xs text-muted-foreground">
                {tr("sectionNav.position", {
                  index: index + 1,
                  total: SECTIONS.length,
                })}
              </span>
            </div>

            {next ? (
              <Button onClick={() => setSection(next)}>
                {sectionLabel(next)}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : planIsActive ? (
              <span className="text-xs text-muted-foreground">
                {tr("editor.changesInPanel")}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                {!canSubmit && (
                  <span className="text-xs text-muted-foreground">
                    {tr("sectionNav.stillNeeded", { count: unmetItems.length })}
                  </span>
                )}
                <Button
                  disabled={!canSubmit}
                  onClick={() => navigate(plan.to("review"))}
                >
                  {tr("editor.reviewSubmit")}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </PlanEditorLayout>
      </div>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        // A plan in force only loses unsubmitted edits; anything else is
        // archived. Nothing here deletes a plan or its tasks.
        title={
          planIsActive || awaitingDecision
            ? tr("editor.discard.title")
            : tr("editor.archive.title")
        }
        description={
          planIsActive
            ? tr("editor.discard.active")
            : awaitingDecision
              ? tr("editor.discard.pending")
              : tr("editor.archive.body")
        }
        confirmLabel={
          planIsActive || awaitingDecision
            ? tr("editor.discard.confirm")
            : tr("editor.archive.confirm")
        }
        cancelLabel={tr("editor.keepEditing")}
        confirmVariant="destructive"
        onConfirm={async () => {
          const stillHere = markHere();
          const outcome = await closeDraft(dmpId);
          if (outcome === "kept") return;
          // Moved on meanwhile (to another plan, or off the editor, as to
          // the library): named, and not taken home from there (R-4). This
          // plan's URL showing it archived in place of the editor is still
          // here.
          const movedOn = !stillHere();
          if (outcome === "archived")
            toast({
              title: movedOn
                ? aboutPlan(tr("editor.archived.title"), dmpId)
                : tr("editor.archived.title"),
              description: tr("editor.archived.body"),
            });
          if (!movedOn) navigate("/");
        }}
      />
    </>
  );
};
