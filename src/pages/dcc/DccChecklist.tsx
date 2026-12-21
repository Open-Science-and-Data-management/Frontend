import React from "react";
import { Helmet } from "react-helmet-async";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { DccItemCard, useConfirmWrite } from "@/components/dcc/DccItemCard";
import { DccSectionTabs } from "@/components/dcc/DccSectionTabs";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { DCC_CHECKLIST, DCC_SECTIONS } from "@/config/dcc";
import { t } from "@/config/dcc/types";
import { translate as tr } from "@/i18n";
import { answeredCount } from "@/config/dcc/progress";
import { aiButtonHint } from "@/config/dcc/aiHint";
import { answersToDirection } from "@/config/dcc/direction";
import { PROMPT_OVERHEAD, estimateCost, tokensIn } from "@/api/aiApi";
import { dccApi } from "@/api/dccApi";
import { reportAiError } from "@/store/aiErrors";
import { AnalyzeProposalError, markRetryUnsafe } from "@/store/aiFailures";
import { useChatStore } from "@/store/chatStore";
import { isDccEditable, useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { usePlanPath, useRoutePlanId } from "@/routes/planRoutes";

const HintLine: React.FC<{ hint: { text: string; warn: boolean } }> = ({ hint }) => (
  <p className={`text-xs ${hint.warn ? "text-warn" : "text-muted-foreground"}`}>
    {hint.text}
  </p>
);

/** A secondary AI action: a small button with its cost (or why it's off) under it. */
const AiTool: React.FC<{
  label: string;
  hint: { text: string; warn: boolean };
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
}> = ({ label, hint, disabled, loading, onClick }) => (
  <div className="flex flex-col gap-1">
    <Button
      variant="ghost"
      size="sm"
      className="justify-start text-ai hover:text-ai"
      disabled={disabled}
      isLoading={loading}
      onClick={onClick}
    >
      <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </Button>
    <div className="pl-3">
      <HintLine hint={hint} />
    </div>
  </div>
);

type Busy = "adjust" | "redraft" | "suggest" | null;

export const DccChecklist: React.FC = () => {
  const navigate = useNavigate();
  const plan = usePlanPath();
  // The plan in the URL: what this page loads, asks about and redrafts.
  const dmpId = useRoutePlanId();
  const planStatus = useDmpStore((s) => s.status);
  const load = useDccStore((s) => s.load);
  const loadStatus = useDccStore((s) => s.status);
  const mode = useDccStore((s) => s.mode);
  const answers = useDccStore((s) => s.answers);
  const suggestions = useDccStore((s) => s.suggestions);
  const coverage = useDmpStore((s) => s.coverage);
  // Re-render when the draft changes so the adjustable fields stay current.
  useDmpStore((s) => s.draft);
  const planProjectId = useDmpStore(
    (s) => s.dmps.find((d) => d.dmp_id === dmpId)?.project_id,
  );
  const fileId = useProjectStore(
    (s) => s.projects.find((p) => p.project_id === planProjectId)?.proposal_file_id,
  );
  const fresh = useDccStore((s) => s.freshFromAnalysis);
  const hasTokensFor = useQuotaStore((s) => s.hasTokensFor);
  const confirmWrite = useConfirmWrite();
  const [section, setSection] = React.useState(1);
  const [busy, setBusy] = React.useState<Busy>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const mounted = React.useRef(true);
  const topRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (dmpId) void load(dmpId);
  }, [dmpId, load]);

  // Leaving the page ends the post-analysis flow. The reset waits a tick so
  // StrictMode's simulated unmount in dev doesn't clear it.
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      queueMicrotask(() => {
        if (!mounted.current) useDccStore.getState().setFreshFromAnalysis(false);
      });
    };
  }, []);

  if (!dmpId) return <Navigate to="/dmps" replace />;

  const editable = isDccEditable(planStatus);
  const count = answeredCount(answers);
  const total = DCC_CHECKLIST.length;
  const items = DCC_CHECKLIST.filter((i) => i.section === section);

  // AI suggestions only count in server mode, as on the cards.
  const direction = answersToDirection(answers, mode === "server" ? suggestions : {});
  const adjustTargets = useDmpStore
    .getState()
    .eligibleBatchTargets()
    .map((t) => t.id);
  const adjustCost = estimateCost.chat(direction);
  const redraftCost = PROMPT_OVERHEAD.analyze_proposal + tokensIn(direction) * 2;
  const suggestCost = estimateCost.chat("");
  const idle = busy === null;
  const hasAnswers = direction !== "";
  const suggestHint = aiButtonHint({
    cost: suggestCost,
    floor: true,
    hasTokens: hasTokensFor(suggestCost),
    editable,
  });
  const redraftHint = aiButtonHint({
    cost: redraftCost,
    floor: true,
    hasTokens: hasTokensFor(redraftCost),
    needsAnswers: true,
    hasAnswers,
    editable,
  });
  const adjustHint = aiButtonHint({
    cost: adjustCost,
    hasTokens: hasTokensFor(adjustCost),
    needsAnswers: true,
    hasAnswers,
    noTargets: adjustTargets.length === 0,
    editable,
  });

  const adjust = async () => {
    setBusy("adjust");
    setNote(null);
    try {
      const result = await useChatStore.getState().suggestChanges({
        dmpId,
        source: "current",
        direction,
        targetIds: adjustTargets,
      });
      if (result && mounted.current) {
        setNote(
          result.proposals > 0
            ? tr("dcc.ai.proposed", { count: result.proposals })
            : tr("dcc.ai.nothingToAdjust"),
        );
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const redraft = async () => {
    if (!planProjectId || !fileId) return;
    const session = currentSession();
    setBusy("redraft");
    setNote(null);
    try {
      const { opened } = await useDmpStore.getState().analyzeProposal({
        projectId: planProjectId,
        fileId,
        direction,
        replace: dmpId,
      });
      // Redrafted for someone who has signed out since: their answers don't
      // go on the draft open now, nor is the next person told about them.
      if (!isCurrentSession(session)) return;
      // The plan is redrafted by now: a failure re-applying the answers
      // isn't answered by redrafting again. The same error goes on, marked.
      if (
        opened &&
        !(await useDccStore
          .getState()
          .reapplyAll(confirmWrite)
          .catch((err: unknown) => {
            throw markRetryUnsafe(err);
          })) &&
        isCurrentSession(session)
      ) {
        setNote(tr("dcc.ai.notReapplied"));
      }
    } catch (err) {
      // The save before the redraft has said why it failed: once is enough.
      if (err instanceof AnalyzeProposalError && err.code === "not_saved") return;
      // Asked for by someone who has signed out since: not theirs to see.
      if (!isCurrentSession(session)) return;
      reportAiError(err, { title: "dcc.ai.redraftFailed", retry: () => void redraft() });
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const askSuggestions = async () => {
    const session = currentSession();
    setBusy("suggest");
    setNote(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const list = await dccApi.suggest(dmpId, controller.signal);
      if (controller.signal.aborted || useDccStore.getState().dmpId !== dmpId) return;
      if (!isCurrentSession(session)) return;
      useDccStore.getState().setSuggestions(list);
      if (list.length === 0) setNote(tr("dcc.ai.noSuggestions"));
    } catch (err) {
      if (!controller.signal.aborted && isCurrentSession(session)) {
        reportAiError(err, {
          title: "dcc.ai.suggestFailed",
          retry: () => void askSuggestions(),
        });
      }
    } finally {
      abortRef.current = null;
      if (mounted.current) setBusy(null);
    }
  };

  const goToEditor = () => {
    useDccStore.getState().setFreshFromAnalysis(false);
    navigate(plan.edit());
  };

  const sectionIndex = DCC_SECTIONS.findIndex((s) => s.section === section);
  const previous = DCC_SECTIONS[sectionIndex - 1];
  const next = DCC_SECTIONS[sectionIndex + 1];
  // Switching section starts the person at its first question.
  const openSection = (n: number) => {
    setSection(n);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={topRef} className="mx-auto max-w-5xl scroll-mt-20 space-y-4 pb-10">
      <Helmet>
        <title>{tr("dcc.title")}</title>
      </Helmet>
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">{tr("dcc.title")}</h1>
          <span className="text-sm text-muted-foreground">
            {tr("dcc.answeredCount", { count, total })}
          </span>
        </div>
        <ProgressBar value={count} max={total} label={tr("dcc.progress")} />
      </div>

      {(mode === "local" || mode === "memory") && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-subtle p-3 text-sm text-warn"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {tr("dcc.localOnly")}
            {mode === "memory" && tr("dcc.memoryOnly")}
          </span>
        </div>
      )}

      {!editable && (
        <div
          role="status"
          className="rounded-md border bg-muted p-3 text-sm"
        >
          {tr("dcc.pendingPlan")}
        </div>
      )}

      {loadStatus === "error" ? (
        <div role="alert" className="space-y-2 rounded-md border p-4 text-sm">
          <p>{tr("dcc.loadFailed")}</p>
          <Button size="sm" onClick={() => void load(dmpId)}>
            {tr("dcc.retry")}
          </Button>
        </div>
      ) : loadStatus !== "ready" ? (
        <p className="text-sm text-muted-foreground">{tr("dcc.loading")}</p>
      ) : (
        <div className="lg:grid lg:grid-cols-[15rem_1fr] lg:gap-6">
          <DccSectionTabs
            active={section}
            answers={answers}
            onChange={openSection}
            // Below the app's sticky 4rem navbar (navbar.tsx), so it never hides under it.
            className="sticky top-16 z-10 bg-background py-2 lg:top-20 lg:self-start lg:py-0"
          />

          <div className="mt-2 min-w-0 space-y-4 lg:mt-0">
            <div className="space-y-4">
              {items.map((item) => (
                <DccItemCard key={item.id} item={item} disabled={!editable} />
              ))}
            </div>

            {/* Moving through the checklist is the page's main action. */}
            <nav
              aria-label={tr("dcc.sectionNav")}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-4"
            >
              {previous ? (
                <Button variant="outline" onClick={() => openSection(previous.section)}>
                  <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                  {tr("dcc.previousSection")}
                </Button>
              ) : (
                <span />
              )}
              {next ? (
                <Button onClick={() => openSection(next.section)}>
                  {tr("dcc.nextSection", { section: next.section, title: t(next.title) })}
                  <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button onClick={goToEditor}>
                  {tr("dcc.finish")}
                  <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </nav>

            {note && (
              <p role="status" className="text-sm text-muted-foreground">
                {note}
              </p>
            )}

            {/* Secondary tools: smaller, out of the way of the next step. */}
            <section
              aria-label={tr("dcc.tools")}
              className="space-y-2 rounded-md border bg-muted/40 p-3"
            >
              <p className="text-xs font-medium text-muted-foreground">{tr("dcc.tools")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {mode === "server" && (
                  <AiTool
                    label={tr("dcc.ai.suggest")}
                    hint={suggestHint}
                    disabled={!editable || !idle || !hasTokensFor(suggestCost)}
                    loading={busy === "suggest"}
                    onClick={() => void askSuggestions()}
                  />
                )}
                {coverage === "low" && fresh && fileId && (
                  <AiTool
                    label={tr("dcc.ai.redraft")}
                    hint={redraftHint}
                    disabled={!editable || !idle || direction === "" || !hasTokensFor(redraftCost)}
                    loading={busy === "redraft"}
                    onClick={() => void redraft()}
                  />
                )}
                <AiTool
                  label={tr("dcc.ai.adjust")}
                  hint={adjustHint}
                  disabled={
                    !editable ||
                    !idle ||
                    direction === "" ||
                    adjustTargets.length === 0 ||
                    !hasTokensFor(adjustCost)
                  }
                  loading={busy === "adjust"}
                  onClick={() => void adjust()}
                />
                <div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    onClick={goToEditor}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {tr("dcc.goToEditor")}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
