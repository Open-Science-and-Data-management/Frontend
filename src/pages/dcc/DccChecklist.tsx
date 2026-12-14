import React from "react";
import { Helmet } from "react-helmet-async";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { DccItemCard, useConfirmWrite } from "@/components/dcc/DccItemCard";
import { DccSectionTabs } from "@/components/dcc/DccSectionTabs";
import { DCC_CHECKLIST } from "@/config/dcc";
import { answeredCount } from "@/config/dcc/progress";
import { aiButtonHint } from "@/config/dcc/aiHint";
import { answersToDirection } from "@/config/dcc/direction";
import { PROMPT_OVERHEAD, estimateCost, tokensIn } from "@/api/aiApi";
import { dccApi } from "@/api/dccApi";
import { reportAiError } from "@/store/aiErrors";
import { useChatStore } from "@/store/chatStore";
import { isDccEditable, useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";

const HintLine: React.FC<{ hint: { text: string; warn: boolean } }> = ({ hint }) => (
  <p className={`text-right text-xs ${hint.warn ? "text-warn" : "text-muted-foreground"}`}>
    {hint.text}
  </p>
);

type Busy = "adjust" | "redraft" | "suggest" | null;

export const DccChecklist: React.FC = () => {
  const navigate = useNavigate();
  const currentDmpId = useDmpStore((s) => s.currentDmpId);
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
    (s) => s.dmps.find((d) => d.dmp_id === s.currentDmpId)?.project_id,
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

  React.useEffect(() => {
    if (currentDmpId) void load(currentDmpId);
  }, [currentDmpId, load]);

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

  if (!currentDmpId) return <Navigate to="/dmps" replace />;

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
        source: "current",
        direction,
        targetIds: adjustTargets,
      });
      if (result && mounted.current) {
        setNote(
          result.proposals > 0
            ? `AI เสนอการแก้ ${result.proposals} รายการ ดูและกดรับได้ในหน้าแก้ไข`
            : "AI ไม่พบจุดที่ต้องปรับตามคำตอบเหล่านี้",
        );
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const redraft = async () => {
    if (!planProjectId || !fileId) return;
    setBusy("redraft");
    setNote(null);
    try {
      const { opened } = await useDmpStore.getState().analyzeProposal({
        projectId: planProjectId,
        fileId,
        direction,
        replace: currentDmpId,
      });
      if (opened && !(await useDccStore.getState().reapplyAll(confirmWrite))) {
        setNote("มีบางคำตอบที่ยังไม่ได้เขียนลงแผนร่างใหม่ เพราะคุณยกเลิกการเปลี่ยนค่า");
      }
    } catch (err) {
      reportAiError(err, { what: "redraft the plan", retry: () => void redraft() });
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const askSuggestions = async () => {
    setBusy("suggest");
    setNote(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const list = await dccApi.suggest(currentDmpId, controller.signal);
      if (controller.signal.aborted || useDccStore.getState().dmpId !== currentDmpId) return;
      useDccStore.getState().setSuggestions(list);
      if (list.length === 0) setNote("AI ยังไม่มีตัวเลือกแนะนำสำหรับแผนนี้");
    } catch (err) {
      if (!controller.signal.aborted) {
        reportAiError(err, {
          what: "suggest options",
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
    navigate("/dmp/create");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <Helmet>
        <title>เช็คตาม DCC Checklist v4</title>
      </Helmet>
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">เช็คตาม DCC Checklist v4</h1>
          <span className="text-sm text-muted-foreground">
            ตอบแล้ว {count}/{total}
          </span>
        </div>
        <ProgressBar value={count} max={total} label="ความคืบหน้า DCC Checklist" />
      </div>

      {(mode === "local" || mode === "memory") && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-subtle p-3 text-sm text-warn"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            คำตอบเก็บไว้ในเครื่องนี้เท่านั้น จะไม่ตามไปเครื่องอื่น และกรรมการยังไม่เห็น
            {mode === "memory" && " และจะหายเมื่อปิดหน้า"}
          </span>
        </div>
      )}

      {!editable && (
        <div
          role="status"
          className="rounded-md border bg-muted p-3 text-sm"
        >
          แผนนี้รอการพิจารณาอยู่ แก้คำตอบไม่ได้จนกว่าจะมีคำตัดสิน
        </div>
      )}

      {loadStatus === "error" ? (
        <div role="alert" className="space-y-2 rounded-md border p-4 text-sm">
          <p>โหลดคำตอบไม่สำเร็จ</p>
          <Button size="sm" onClick={() => void load(currentDmpId)}>
            ลองอีกครั้ง
          </Button>
        </div>
      ) : loadStatus !== "ready" ? (
        <p className="text-sm text-muted-foreground">กำลังโหลด...</p>
      ) : (
        <>
          <DccSectionTabs active={section} answers={answers} onChange={setSection} />
          <div className="space-y-4">
            {items.map((item) => (
              <DccItemCard key={item.id} item={item} disabled={!editable} />
            ))}
          </div>
        </>
      )}

      {note && (
        <p role="status" className="text-sm text-muted-foreground">
          {note}
        </p>
      )}

      <div className="flex flex-wrap items-start justify-end gap-3">
        {mode === "server" && (
          <div className="flex max-w-56 flex-col items-end gap-1">
            <Button
              variant="ai"
              disabled={!editable || !idle || !hasTokensFor(suggestCost)}
              isLoading={busy === "suggest"}
              onClick={() => void askSuggestions()}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              ขอตัวเลือกจาก AI
            </Button>
            <HintLine hint={suggestHint} />
          </div>
        )}
        {coverage === "low" && fresh && fileId && (
          <div className="flex max-w-56 flex-col items-end gap-1">
            <Button
              variant="ai"
              disabled={!editable || !idle || direction === "" || !hasTokensFor(redraftCost)}
              isLoading={busy === "redraft"}
              onClick={() => void redraft()}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              ให้ AI ร่างใหม่ทั้งแผนด้วยคำตอบเหล่านี้
            </Button>
            <HintLine hint={redraftHint} />
          </div>
        )}
        <div className="flex max-w-56 flex-col items-end gap-1">
          <Button
            variant="ai"
            disabled={
              !editable ||
              !idle ||
              direction === "" ||
              adjustTargets.length === 0 ||
              !hasTokensFor(adjustCost)
            }
            isLoading={busy === "adjust"}
            onClick={() => void adjust()}
          >
            <Sparkles className="mr-1.5 h-4 w-4" />
            ให้ AI ปรับคำอธิบายตามคำตอบ
          </Button>
          <HintLine hint={adjustHint} />
        </div>
        <Button variant="outline" onClick={goToEditor}>
          ไปหน้าแก้ไข
        </Button>
      </div>
    </div>
  );
};
