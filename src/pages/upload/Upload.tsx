import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Sparkles, ArrowRight, FolderKanban, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AiProgress } from "@/components/ui/ai-progress";
import { QuotaIndicator } from "@/components/ui/quota-indicator";
import {
  FileDropzone,
  validateProposalFile,
} from "@/components/ui/file-dropzone";
import { CreateProjectDialog } from "@/components/project/CreateProjectDialog";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { estimateCost } from "@/api/aiApi";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { useProjectStore } from "@/store/projectStore";
import { ApiError } from "@/api/http";
import { BackLink } from "@/components/ui/back-link";
import { reportAiError } from "@/store/aiErrors";
import { editPath, planPath } from "@/routes/planRoutes";
import { useT, type MessageKey } from "@/i18n";

// Real phases, each advanced when its request finishes.
const PROGRESS_STEPS: MessageKey[] = [
  "upload.step.uploading",
  "upload.step.analyzing",
  "upload.step.opening",
];

type Stage = "idle" | "confirming" | "analyzing";

export const Upload: React.FC = () => {
  const navigate = useNavigate();
  const say = useT();
  const [searchParams] = useSearchParams();
  const { analyzeProposal, startManual } = useDmpStore();
  const tokensLeft = useQuotaStore((s) => s.tokensLeft());
  const hasTokensFor = useQuotaStore((s) => s.hasTokensFor);
  const { projects, files, uploadFile, updateProject } = useProjectStore();

  // What the person picked (or the link named). Projects load from the
  // server after the page can already be open, so the project in use is
  // worked out on each render: the pick if it exists, else the first one.
  // Reading projects[0] only once left this empty after a reload, with the
  // select showing a project that nothing had chosen.
  const [chosenProject, setProjectId] = React.useState<string>(
    searchParams.get("project") ?? "",
  );
  // Opened from a project's page, back leads there; otherwise to the
  // library this page adds a plan to.
  const fromProject = projects.find(
    (p) => p.project_id === searchParams.get("project"),
  );
  const projectId = projects.some((p) => p.project_id === chosenProject)
    ? chosenProject
    : (projects[0]?.project_id ?? "");
  const [createProjectOpen, setCreateProjectOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<MessageKey | undefined>();
  const [stage, setStage] = React.useState<Stage>("idle");
  const [progressStep, setProgressStep] = React.useState(0);
  // Lets the person stop waiting. The server has already read the file by
  // then, so what it spent still counts.
  const abortRef = React.useRef<AbortController | null>(null);
  // The proposal this page already stored, so trying the analysis again
  // doesn't upload it again (each upload re-embeds the file and spends
  // quota; audit F9).
  const uploadedRef = React.useRef<{
    file: File;
    projectId: string;
    fileId: string;
  } | null>(null);
  // Leaving the page stops what it started, and nothing it started may
  // move the person afterwards.
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const existingProposal = files.find(
    (f) =>
      f.project_id === projectId &&
      f.purpose === "proposal" &&
      !f.superseded_at,
  );

  /**
   * The proposal this page stored for exactly this file and project, if
   * it's still the project's current proposal (not replaced by another
   * upload, say from another tab). Anything else is uploaded again.
   */
  const reusableUpload = () => {
    const done = uploadedRef.current;
    if (!done || done.file !== file || done.projectId !== projectId) return null;
    const stored = useProjectStore
      .getState()
      .files.find((f) => f.file_id === done.fileId);
    return stored && !stored.superseded_at ? done.fileId : null;
  };

  const handleFileSelect = (selected: File) => {
    const error = validateProposalFile(selected);
    setFileError(error ?? undefined);
    setFile(error ? null : selected);
  };

  const runAnalysis = async () => {
    if (!file || !projectId) return;
    const session = currentSession();
    setStage("analyzing");
    setProgressStep(0);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      // The proposal is stored against the project before AI reads it,
      // once: a retry of the same file reuses it.
      const fileId =
        reusableUpload() ??
          ((
              await uploadFile({
                file,
                projectId,
                purpose: "proposal",
                signal: controller.signal,
              })
            ).file_id as string);
      // Whoever signed in since doesn't have it analyzed in their name, nor
      // on their budget; the page is theirs to start from.
      if (!isCurrentSession(session)) {
        setStage("idle");
        return;
      }
      uploadedRef.current = { file, projectId, fileId };
      if (!mounted.current) return;
      setProgressStep(1);
      const { opened, dmpId } = await analyzeProposal({
        projectId,
        fileId,
        signal: controller.signal,
      });
      if (!mounted.current || controller.signal.aborted) return;
      // Analyzed for someone who has signed out since: nobody is moved.
      if (!isCurrentSession(session)) {
        setStage("idle");
        return;
      }
      // The server marked the project active; show it.
      updateProject(projectId, { status: "active" });
      setProgressStep(PROGRESS_STEPS.length);
      // Filed but not opened means the person went to another plan; the
      // store already told them where the new one is.
      if (!opened) setStage("idle");
      else {
        // The checklist page offers the AI re-draft when the draft is thin.
        useDccStore.getState().setFreshFromAnalysis(true);
        navigate(planPath(dmpId, "dcc"));
      }
    } catch (err) {
      // Stopped by the person or by leaving the page, or an upload failure
      // the store reported.
      if (!mounted.current) return;
      setStage("idle");
      if (controller.signal.aborted) return;
      // Asked for by someone who has signed out since: not theirs to see.
      if (!isCurrentSession(session)) return;
      // The server no longer has that file: the next try uploads it again.
      if (err instanceof ApiError && err.code.startsWith("file_"))
        uploadedRef.current = null;
      if (!(err instanceof ApiError && err.code.startsWith("file_")))
        reportAiError(err, { title: "upload.analyzeFailed" });
    } finally {
      abortRef.current = null;
    }
  };

  const handleSkipAi = async () => {
    if (!projectId) return;
    const session = currentSession();
    if (file && !reusableUpload()) {
      try {
        await uploadFile({ file, projectId, purpose: "proposal" });
      } catch {
        return; // reported by the store
      }
    }
    // Uploaded for someone who has signed out since: no plan is started in
    // the next person's name.
    if (!isCurrentSession(session)) return;
    const dmpId = await startManual(projectId);
    if (dmpId && mounted.current) navigate(editPath(dmpId));
  };

  const analyzeCost = file ? estimateCost.analyzeProposal(file) : 0;
  const canAffordAnalyze = file
    ? hasTokensFor(analyzeCost)
    : tokensLeft === null || tokensLeft > 0;
  const canAnalyze = Boolean(file) && Boolean(projectId) && canAffordAnalyze;

  return (
    <>
      <Helmet>
        <title>{say("upload.pageTitle")}</title>
      </Helmet>

      <div className="mx-auto max-w-xl space-y-6 py-8">
        {/* Hidden mid-analysis: Stop is the way out then. */}
        {stage !== "analyzing" &&
          (fromProject ? (
            <BackLink to={`/projects/${fromProject.project_id}`}>
              {fromProject.project_name}
            </BackLink>
          ) : (
            <BackLink to="/dmps">{say("dmp.myDmps")}</BackLink>
          ))}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {say("upload.heading")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {say("upload.intro")}
          </p>
        </div>

        {stage === "analyzing" ? (
          <div className="rounded-lg border bg-card p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-medium text-ai">
              <Sparkles className="h-4 w-4" />
              {say("upload.analyzingNow")}
            </div>
            <AiProgress
              steps={PROGRESS_STEPS.map((step) => say(step))}
              activeIndex={progressStep}
            />
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {say("upload.stopNote")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => abortRef.current?.abort()}
              >
                <Square className="mr-1.5 h-3 w-3" />
                {say("upload.stop")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-lg border bg-card p-4">
              <label htmlFor="upload-project" className="text-sm font-medium">
                {say("upload.project")}
              </label>
              <p className="mb-2 text-xs text-muted-foreground">
                {say("upload.projectHint")}
              </p>
              {projects.length === 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateProjectOpen(true)}
                >
                  <FolderKanban className="mr-1.5 h-3.5 w-3.5" />
                  {say("upload.createProjectFirst")}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Select
                    id="upload-project"
                    className="flex-1"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                  >
                    {projects.map((project) => (
                      <option
                        key={project.project_id}
                        value={project.project_id}
                      >
                        {project.project_name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateProjectOpen(true)}
                  >
                    {say("upload.newProject")}
                  </Button>
                </div>
              )}
              {existingProposal && (
                <p className="mt-2 text-xs text-warn">
                  {say("upload.replacesProposal", {
                    filename: existingProposal.filename,
                  })}
                </p>
              )}
            </div>

            <FileDropzone
              file={file}
              onFileSelect={handleFileSelect}
              onRemove={() => {
                setFile(null);
                setFileError(undefined);
              }}
              error={fileError}
            />

            <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-medium">{say("upload.tokens")}</p>
                <p className="text-xs text-muted-foreground">
                  {file
                    ? say("upload.fileCost", {
                        cost: analyzeCost.toLocaleString(),
                      })
                    : say("upload.tokensSpentOn")}
                </p>
              </div>
              <QuotaIndicator />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                className="flex-1"
                variant="ai"
                disabled={!canAnalyze}
                onClick={() => setStage("confirming")}
              >
                <Sparkles className="mr-2 h-4 w-4" />
                {say("upload.analyze")}
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={!projectId}
                onClick={handleSkipAi}
              >
                {say("upload.skipAi")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
            {!canAffordAnalyze && (
              <p className="text-center text-xs text-warn">
                {say("upload.notEnoughTokens")}
              </p>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={stage === "confirming"}
        onOpenChange={(open) => setStage(open ? "confirming" : "idle")}
        title={say("upload.confirmTitle")}
        description={say("upload.confirmBody", {
          cost: analyzeCost.toLocaleString(),
          left: formatTokensLeft(tokensLeft),
        })}
        confirmLabel={say("upload.confirmAnalyze")}
        cancelLabel={say("dmp.cancel")}
        confirmVariant="ai"
        onConfirm={runAnalysis}
      />

      <CreateProjectDialog
        open={createProjectOpen}
        onOpenChange={setCreateProjectOpen}
        onCreated={(project) => setProjectId(project.project_id as string)}
      />
    </>
  );
};
