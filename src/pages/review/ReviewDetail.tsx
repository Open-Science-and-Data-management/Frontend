import React from "react";
import { useDates } from "@/i18n/dates";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FolderKanban,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DmpReview } from "@/components/dmp/DmpReview";
import { DccSummary } from "@/components/dcc/DccSummary";
import { RdmSyncPanel } from "@/components/dmp/RdmSyncPanel";
import { ChangeList } from "@/components/review/ChangeList";
import { VersionHistory } from "@/components/review/VersionHistory";
import { reviewedSnapshot, useDmpLibrary } from "@/hooks/useDmpLibrary";
import { computeReadiness } from "@/hooks/useDmpReadiness";
import { planModeOf, statusLabel } from "@/config/plan-mode";
import { userFullName } from "@/schemas/user";
import { useCurrentUser } from "@/store/authStore";
import { useDmpStore, type Approver } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { toastForSession } from "@/store/toastStore";
import { useStillHere } from "@/hooks/useStillHere";
import { translate, useT } from "@/i18n";

type Decision = "approve" | "return";

export const ReviewDetail: React.FC = () => {
  const { dmpId } = useParams<{ dmpId: string }>();
  const navigate = useNavigate();
  const say = useT();
  const dates = useDates();
  const library = useDmpLibrary();
  const reviewer = useCurrentUser();
  const approveDmp = useDmpStore((s) => s.approveDmp);
  const returnDmp = useDmpStore((s) => s.returnDmp);
  const projects = useProjectStore((s) => s.projects);
  const getResearcherFor = useProjectStore((s) => s.getResearcherFor);
  const markHere = useStillHere();

  const [note, setNote] = React.useState("");
  // The exports name who approved a plan and in what capacity, so the
  // position is asked for; the person is whoever is signed in.
  const [position, setPosition] = React.useState("Committee member");
  const [confirming, setConfirming] = React.useState<Decision | null>(null);

  const record = library.find((d) => d.dmp_id === dmpId);

  // Lists carry no plan content, so the plan under review is fetched here.
  // No decision can be made until it has arrived.
  const refreshDmp = useDmpStore((s) => s.refreshDmp);
  const [content, setContent] = React.useState<"loading" | "ready" | "error">(
    "loading",
  );
  const loadContent = React.useCallback(() => {
    if (!dmpId) return () => {};
    let live = true;
    setContent("loading");
    refreshDmp(dmpId)
      .then(() => live && setContent("ready"))
      .catch(() => live && setContent("error"));
    return () => {
      live = false;
    };
  }, [dmpId, refreshDmp]);
  React.useEffect(loadContent, [loadContent]);

  if (!record && content === "loading") {
    return (
      <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
        {say("reviewPage.loadingPlan")}
      </div>
    );
  }

  if (!record) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-medium">{say("reviewPage.notFound")}</p>
        <Button variant="outline" asChild>
          <Link to="/review">{say("reviewPage.backToQueue")}</Link>
        </Button>
      </div>
    );
  }

  const project = projects.find((p) => p.project_id === record.project_id);
  const researcher = getResearcherFor(record.project_id);
  const pending = record.versions.find((v) => v.status === "pending");
  const active = record.versions.find(
    (v) => v.number === record.active_version,
  );
  const isRevision = Boolean(pending && active);
  const snapshot = reviewedSnapshot(record);
  const readiness = computeReadiness(snapshot);

  const approver: Approver | undefined =
    reviewer && position.trim()
      ? {
          user_id: reviewer.user_id,
          name: userFullName(reviewer),
          position: position.trim(),
          mbox: reviewer.email,
        }
      : undefined;

  const decide = async () => {
    if (!pending || !approver || !confirming) return;
    const decided = record;
    const stillHere = markHere();
    const toast = toastForSession();
    // Moved on meanwhile (to another plan's review, or off these screens):
    // the notice names the plan, and the reviewer stays where they are (R-3).
    const about = (title: string) =>
      stillHere() ? title : `${title} \u2014 ${decided.title}`;
    if (confirming === "approve") {
      if (!(await approveDmp(decided.dmp_id, approver, note))) return;
      toast({
        title: about(
          translate("reviewPage.versionApproved", { number: pending.number }),
        ),
        description: researcher
          ? {
              key: "reviewPage.researcherNotified",
              vars: { name: userFullName(researcher) },
            }
          : undefined,
      });
    } else {
      if (!(await returnDmp(decided.dmp_id, approver, note.trim()))) return;
      toast({
        title: about(
          translate("reviewPage.versionSentBack", { number: pending.number }),
        ),
        description: { key: "reviewPage.commentsSent" },
      });
    }
    setConfirming(null);
    if (stillHere()) navigate("/review");
  };

  return (
    <>
      <Helmet>
        <title>{say("reviewPage.pageTitle", { title: record.title })}</title>
      </Helmet>

      <div className="space-y-6">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to="/review">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            {say("reviewPage.queue")}
          </Link>
        </Button>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {record.title}
            </h1>
            <StatusBadge status={record.status}>
              {/* The mode frozen on submission, not the project's today. */}
              {statusLabel(record.status, planModeOf(record, projects))}
            </StatusBadge>
          </div>
          <p className="text-sm text-muted-foreground">
            {[
              project?.project_name,
              researcher && userFullName(researcher),
              pending &&
                say("reviewPage.submittedOn", {
                  date: dates.date(pending.created_at, "date"),
                }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {pending && (
            <div className="flex flex-wrap gap-1.5">
              <Chip variant="outline">
                {say("reviewPage.version", { number: pending.number })}
              </Chip>
              {isRevision ? (
                <Chip variant="warn">
                  {say("reviewPage.revisionOf", {
                    number: active?.number ?? "",
                  })}
                </Chip>
              ) : (
                <Chip variant="ai">{say("reviewPage.firstSubmission")}</Chip>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            {isRevision && pending && (
              <section className="rounded-lg border border-warn/40 bg-card p-5">
                <h2 className="font-semibold">
                  {say("reviewPage.whatChanged", {
                    number: active?.number ?? "",
                  })}
                </h2>
                <p className="mb-4 mt-0.5 text-xs text-muted-foreground">
                  {say("reviewPage.staysInForce", {
                    number: active?.number ?? "",
                  })}
                </p>
                <ChangeList changes={pending.changes} />
              </section>
            )}

            {!pending && (
              <p className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                {active
                  ? say("reviewPage.showingInForce", { number: active.number })
                  : say("reviewPage.showingDraft")}
              </p>
            )}

            {content === "ready" ? (
              <DmpReview draft={snapshot} />
            ) : content === "loading" ? (
              <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
                {say("reviewPage.loadingContent")}
              </p>
            ) : (
              <div className="space-y-3 rounded-lg border border-destructive/40 bg-card p-6">
                <p className="text-sm">{say("reviewPage.contentFailed")}</p>
                <Button variant="outline" size="sm" onClick={loadContent}>
                  {say("reviewPage.tryAgain")}
                </Button>
              </div>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            {pending ? (
              <section className="space-y-3 rounded-lg border bg-card p-4">
                <h2 className="text-sm font-semibold">
                  {say("reviewPage.yourDecision")}
                </h2>
                <div>
                  <label
                    htmlFor="review-position"
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    {reviewer
                      ? say("reviewPage.recordedAs", {
                          name: userFullName(reviewer),
                        })
                      : say("reviewPage.recordedAsUnknown")}
                  </label>
                  <Input
                    id="review-position"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder={say("reviewPage.positionPlaceholder")}
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="review-note"
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    {say("reviewPage.comments")}
                  </label>
                  <Textarea
                    id="review-note"
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={say("reviewPage.commentsPlaceholder")}
                    className="text-sm"
                  />
                </div>
                <Button
                  className="w-full"
                  variant="ok"
                  disabled={!approver || content !== "ready"}
                  onClick={() => setConfirming("approve")}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {say("reviewPage.approveVersion", { number: pending.number })}
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={!note.trim() || !approver || content !== "ready"}
                  onClick={() => setConfirming("return")}
                >
                  <Undo2 className="mr-2 h-4 w-4" />
                  {say("reviewPage.sendBack")}
                </Button>
                {!note.trim() && (
                  <p className="text-xs text-muted-foreground">
                    {say("reviewPage.addComment")}
                  </p>
                )}
              </section>
            ) : (
              <section className="rounded-lg border bg-card p-4">
                <h2 className="text-sm font-semibold">
                  {say("reviewPage.noDecision")}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {say("reviewPage.noDecisionHint")}
                </p>
              </section>
            )}

            {content === "ready" && dmpId && (
              <DccSummary dmpId={dmpId} variant="committee" />
            )}

            {content === "ready" && dmpId && <RdmSyncPanel dmpId={dmpId} />}

            {content === "ready" && (
              <section className="space-y-2 rounded-lg border bg-card p-4">
                <h2 className="text-sm font-semibold">
                  {say("reviewPage.completeness")}
                </h2>
                {readiness.canSubmit ? (
                  <p className="flex items-start gap-1.5 text-xs text-ok">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {say("reviewPage.complete")}
                  </p>
                ) : (
                  <>
                    <p className="flex items-start gap-1.5 text-xs text-warn">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {say(
                        readiness.unmetItems.length === 1
                          ? "reviewPage.incomplete.one"
                          : "reviewPage.incomplete.other",
                        { count: readiness.unmetItems.length },
                      )}
                    </p>
                    <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                      {readiness.unmetItems.map((item) => (
                        <li key={item.label}>{item.label}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            <section className="space-y-3 rounded-lg border bg-card p-4">
              <h2 className="text-sm font-semibold">
                {say("reviewPage.versionHistory")}
              </h2>
              <VersionHistory record={record} />
            </section>

            {project && (
              <Button variant="outline" className="w-full" asChild>
                <Link to={`/projects/${project.project_id}`}>
                  <FolderKanban className="mr-2 h-4 w-4" />
                  {say("reviewPage.projectProgress")}
                </Link>
              </Button>
            )}
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={
          confirming === "approve"
            ? say("reviewPage.confirmApprove", {
                number: pending?.number ?? "",
              })
            : say("reviewPage.confirmSendBack", {
                number: pending?.number ?? "",
              })
        }
        description={say(
          confirming === "approve"
            ? isRevision
              ? "reviewPage.approveRevisionHint"
              : "reviewPage.approveFirstHint"
            : isRevision
              ? "reviewPage.sendBackRevisionHint"
              : "reviewPage.sendBackFirstHint",
        )}
        confirmLabel={say(
          confirming === "approve"
            ? "reviewPage.approve"
            : "reviewPage.sendBack",
        )}
        cancelLabel={say("reviewPage.keepReviewing")}
        onConfirm={decide}
      />
    </>
  );
};
