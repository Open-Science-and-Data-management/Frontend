import React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import { useOpenPlanMode } from "@/hooks/usePlanMode";
import { dmpSchema } from "@/schemas/dmp/dmp.schema";
import { diffPlans } from "@/config/plan-diff";
import {
  buildExport,
  downloadJson,
  exportSource,
  EXPORT_FORMATS,
  type ExportFormat,
} from "@/api/exportDmp";
import { useRoutePlanId } from "@/routes/planRoutes";
import { useT } from "@/i18n";

/** Download the plan as a standards document, in either format. */
export const ExportPanel: React.FC = () => {
  const say = useT();
  const draft = useDmpStore((s) => s.draft);
  const status = useDmpStore((s) => s.status);
  const dmps = useDmpStore((s) => s.dmps);
  // The plan on screen (its URL). The draft is the editor's, so it's only
  // exported while the editor holds this plan.
  const dmpId = useRoutePlanId();
  const ownsDraft = useDmpStore((s) => dmpId !== null && s.openDmpId === dmpId);
  const projects = useProjectStore((s) => s.projects);
  const toast = useToastStore((s) => s.toast);
  const planMode = useOpenPlanMode();
  const record = dmps.find((d) => d.dmp_id === dmpId);
  const { plan, version } = exportSource({ draft, record });
  const canExport = ownsDraft && dmpSchema.safeParse(plan).success;
  // Edits since the version in force, which the file deliberately leaves out.
  const waiting = record?.versions.find((v) => v.status === "pending");
  const unexported = version !== undefined && diffPlans(plan, draft).length > 0;
  const projectName = projects.find(
    (p) => p.project_id === draft.project_id,
  )?.project_name;

  const run = (format: ExportFormat) => {
    if (!dmpId || !ownsDraft) return;
    const result = buildExport(format, {
      draft,
      status,
      record,
      dmpId,
      planMode,
      projectName,
    });
    if (!result.ok) {
      toast({
        title: { key: "export.notYet" },
        description: { key: result.reason, vars: result.vars },
        variant: "destructive",
      });
      return;
    }
    downloadJson(result.json, result.filename);
    toast({ title: { key: "export.done" }, description: result.filename });
  };

  return (
    <section
      aria-label={say("export.label")}
      className="rounded-lg border bg-card p-5 text-left"
    >
      <h2 className="text-sm font-semibold">{say("export.heading")}</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {!canExport
          ? say("export.finishFirst")
          : version !== undefined
            ? say("export.versionInForce", { number: version })
            : say("export.files")}
      </p>
      {unexported && (
        <p className="mt-2 rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
          {waiting
            ? say("export.withoutWaiting", { number: waiting.number })
            : say("export.withoutEdits")}
        </p>
      )}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(Object.keys(EXPORT_FORMATS) as ExportFormat[]).map((format) => (
          <Button
            key={format}
            variant="outline"
            disabled={!canExport}
            onClick={() => run(format)}
            className="h-auto justify-start whitespace-normal py-2 text-left"
          >
            <Download className="mr-2 h-4 w-4 shrink-0" />
            <span className="grid">
              <span>{EXPORT_FORMATS[format].label}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {say(EXPORT_FORMATS[format].detail)}
              </span>
            </span>
          </Button>
        ))}
      </div>
    </section>
  );
};
