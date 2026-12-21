import React from "react";
import { useT, valueText } from "@/i18n";
import { useDates } from "@/i18n/dates";
import { FileText, Download, Trash2, Upload as UploadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { Chip } from "@/components/ui/chip";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { FilePurpose } from "@/schemas/shared";
import { fileApi } from "@/api/fileApi";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";
import { errorText } from "@/api/errorText";
import { ApiError } from "@/api/http";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { archiveFileOnServer } from "@/store/serverSync";
import type { FileRecord } from "@/types/file";

const PURPOSE_VARIANTS: Record<FileRecord["purpose"], "ai" | "ok" | "neutral"> =
  {
    proposal: "ai",
    task_deliverable: "ok",
    evidence: "neutral",
  };

export const formatBytes = (
  bytes: number | undefined,
  say: ReturnType<typeof useT>,
) => {
  if (bytes === undefined) return say("file.sizeUnknown");
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

interface FileListProps {
  projectId: string;
  /** Download only — for reviewers looking at someone else's project. */
  readOnly?: boolean;
}

export const FileList: React.FC<FileListProps> = ({ projectId, readOnly }) => {
  const say = useT();
  const { files, projects, uploadFile, removeFile, uploadingFor } =
    useProjectStore();
  const confirm = useConfirm();
  const toast = useToastStore((s) => s.toast);
  const dates = useDates();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [purpose, setPurpose] =
    React.useState<FileRecord["purpose"]>("evidence");

  // Superseded files sink below the current ones. Archived files stay in
  // the cache (a task's evidence still points at them) but leave the list.
  const projectFiles = files
    .filter(
      (f) =>
        f.project_id === projectId &&
        !(f as FileRecord & { archived_at?: Date }).archived_at,
    )
    .sort(
      (a, b) =>
        Number(Boolean(a.superseded_at)) - Number(Boolean(b.superseded_at)),
    );
  const isUploading = uploadingFor === projectId;

  // A project holds exactly one proposal — once it has one, replacing it is
  // an explicit action on the Proposal card, not a purpose in this dropdown.
  const hasProposal = Boolean(
    projects.find((p) => p.project_id === projectId)?.proposal_file_id,
  );
  const purposeOptions = FilePurpose.options.filter(
    (option) => option !== "proposal" || !hasProposal,
  );
  const effectivePurpose = purposeOptions.includes(purpose)
    ? purpose
    : purposeOptions[0];

  const handleFiles = async (fileList: FileList | null) => {
    const picked = fileList?.[0];
    if (!picked) return;
    try {
      await uploadFile({ file: picked, projectId, purpose: effectivePurpose });
      toast({ title: { key: "file.uploaded", vars: { name: picked.name } } });
    } catch {
      // The store has already said why ("Upload failed").
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDownload = async (record: FileRecord) => {
    let url: string | null;
    try {
      url = await fileApi.download(record.file_id as string);
    } catch (err) {
      toast({
        title: { key: "file.downloadFailed", vars: { name: record.filename } },
        description: errorText(err).message,
        variant: "destructive",
      });
      return;
    }
    if (!url) {
      toast({
        title: { key: "file.noCopy" },
        description: { key: "file.noCopyHint" },
      });
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = record.filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const archive = async (record: FileRecord) => {
    const session = currentSession();
    const vars = { name: record.filename };
    try {
      await archiveFileOnServer(record.file_id as string);
      toast({ title: { key: "file.archived", vars } });
    } catch (err) {
      // Asked for by someone who has signed out since: not theirs to see.
      if (!isCurrentSession(session)) return;
      toast({
        title: { key: "file.archiveFailed", vars },
        description: errorText(err).message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{say("file.title")}</h2>
          <p className="text-xs text-muted-foreground">{say("file.intro")}</p>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2">
            <Select
              aria-label={say("file.purpose")}
              className="w-36"
              value={effectivePurpose}
              onChange={(e) =>
                setPurpose(e.target.value as FileRecord["purpose"])
              }
            >
              {purposeOptions.map((option) => (
                <option key={option} value={option}>
                  {valueText("file.purpose", option, say)}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isUploading}
              onClick={() => inputRef.current?.click()}
            >
              <UploadIcon className="mr-1.5 h-3.5 w-3.5" />
              {say("file.upload")}
            </Button>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              aria-label={say("file.uploadLabel")}
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
        )}
      </div>

      {projectFiles.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={say("file.none")}
          description={
            readOnly ? say("file.noneHintReadOnly") : say("file.noneHint")
          }
        />
      ) : (
        <ul className="space-y-2">
          {projectFiles.map((record) => (
            <li
              key={record.file_id}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border bg-card p-3",
                record.superseded_at && "opacity-60",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {record.filename}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(record.metadata?.byte_size, say)} ·{" "}
                    {dates.date(record.uploaded_at, "date")}
                    {record.superseded_at &&
                      ` · ${say("file.replaced", { date: dates.date(record.superseded_at, "date") })}`}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {record.superseded_at ? (
                  <Chip variant="neutral">{say("file.superseded")}</Chip>
                ) : (
                  <Chip variant={PURPOSE_VARIANTS[record.purpose]}>
                    {valueText("file.purpose", record.purpose, say)}
                  </Chip>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={say("file.downloadNamed", {
                    name: record.filename,
                  })}
                  onClick={() => handleDownload(record)}
                >
                  <Download className="h-4 w-4" />
                </Button>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                    aria-label={say("file.removeNamed", {
                      name: record.filename,
                    })}
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: say("file.removeConfirm", {
                            name: record.filename,
                          }),
                          description: say("file.removeConfirmHint"),
                          confirmLabel: say("file.remove"),
                          cancelLabel: say("dialog.keep"),
                        }))
                      )
                        return;
                      try {
                        await removeFile(record.file_id as string);
                        toast({
                          title: {
                            key: "file.removed",
                            vars: { name: record.filename },
                          },
                        });
                      } catch (err) {
                        // Evidence is the record of work done: it can be
                        // archived (kept, out of the list), never deleted.
                        const inUse =
                          err instanceof ApiError && err.code === "file_in_use";
                        toast({
                          title: {
                            key: inUse ? "file.inUse" : "file.removeFailed",
                            vars: { name: record.filename },
                          },
                          description: inUse
                            ? { key: "file.inUseHint" }
                            : errorText(err).message,
                          variant: "destructive",
                          ...(inUse
                            ? {
                                action: {
                                  label: { key: "file.archive" },
                                  onClick: () => void archive(record),
                                },
                              }
                            : {}),
                        });
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
