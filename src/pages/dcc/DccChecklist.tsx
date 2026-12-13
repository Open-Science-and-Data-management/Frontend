import React from "react";
import { Helmet } from "react-helmet-async";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { DccItemCard } from "@/components/dcc/DccItemCard";
import { DccSectionTabs } from "@/components/dcc/DccSectionTabs";
import { DCC_CHECKLIST } from "@/config/dcc";
import { answeredCount } from "@/config/dcc/progress";
import { isDccEditable, useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";

export const DccChecklist: React.FC = () => {
  const navigate = useNavigate();
  const currentDmpId = useDmpStore((s) => s.currentDmpId);
  const planStatus = useDmpStore((s) => s.status);
  const load = useDccStore((s) => s.load);
  const loadStatus = useDccStore((s) => s.status);
  const mode = useDccStore((s) => s.mode);
  const answers = useDccStore((s) => s.answers);
  const [section, setSection] = React.useState(1);

  React.useEffect(() => {
    if (currentDmpId) void load(currentDmpId);
  }, [currentDmpId, load]);

  if (!currentDmpId) return <Navigate to="/dmps" replace />;

  const editable = isDccEditable(planStatus);
  const count = answeredCount(answers);
  const total = DCC_CHECKLIST.length;
  const items = DCC_CHECKLIST.filter((i) => i.section === section);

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

      <div className="flex justify-end">
        <Button variant="outline" onClick={() => navigate("/dmp/create")}>
          ไปหน้าแก้ไข
        </Button>
      </div>
    </div>
  );
};
