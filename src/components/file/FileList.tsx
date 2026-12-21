import React from "react";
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
import { ApiError } from "@/api/http";
import { archiveFileOnServer } from "@/store/serverSync";
import type { FileRecord } from "@/types/file";

const PURPOSE_LABELS: Record<FileRecord["purpose"], string> = {
  proposal: "Proposal",
  task_deliverable: "Deliverable",
  evidence: "Evidence",
};

const PURPOSE_VARIANTS: Record<FileRecord["purpose"], "ai" | "ok" | "neutral"> =
  {
    proposal: "ai",
    task_deliverable: "ok",
    evidence: "neutral",
  };

export const formatBytes = (bytes: number | undefined) => {
  if (bytes === undefined) return "Size unknown";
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
      toast({ title: `${picked.name} uploaded` });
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
        title: `Couldn't download ${record.filename}`,
        description: err instanceof Error ? err.message : undefined,
        variant: "destructive",
      });
      return;
    }
    if (!url) {
      toast({
        title: "No local copy available",
        description:
          "File contents aren't kept between sessions. Upload it again to download it.",
      });
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = record.filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Files</h2>
          <p className="text-xs text-muted-foreground">
            Proposals, task deliverables, and supporting evidence.
          </p>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2">
            <Select
              aria-label="File purpose"
              className="w-36"
              value={effectivePurpose}
              onChange={(e) =>
                setPurpose(e.target.value as FileRecord["purpose"])
              }
            >
              {purposeOptions.map((option) => (
                <option key={option} value={option}>
                  {PURPOSE_LABELS[option]}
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
              Upload file
            </Button>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              aria-label="Upload a file to this project"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
        )}
      </div>

      {projectFiles.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No files yet"
          description={
            readOnly
              ? "Nothing has been uploaded to this project."
              : "Upload a proposal, a task deliverable, or supporting evidence."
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
                    {formatBytes(record.metadata?.byte_size)} ·{" "}
                    {dates.date(record.uploaded_at, "date")}
                    {record.superseded_at &&
                      ` · replaced ${dates.date(record.superseded_at, "date")}`}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {record.superseded_at ? (
                  <Chip variant="neutral">Superseded</Chip>
                ) : (
                  <Chip variant={PURPOSE_VARIANTS[record.purpose]}>
                    {PURPOSE_LABELS[record.purpose]}
                  </Chip>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Download ${record.filename}`}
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
                    aria-label={`Remove ${record.filename}`}
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: `Remove ${record.filename}?`,
                          description:
                            "The file and anything referencing it lose this attachment.",
                          confirmLabel: "Remove file",
                          cancelLabel: "Keep",
                        }))
                      )
                        return;
                      try {
                        await removeFile(record.file_id as string);
                        toast({ title: `${record.filename} removed` });
                      } catch (err) {
                        // Evidence is the record of work done: it can be
                        // archived (kept, out of the list), never deleted.
                        const inUse =
                          err instanceof ApiError && err.code === "file_in_use";
                        toast({
                          title: inUse
                            ? `${record.filename} is a task's evidence`
                            : `${record.filename} wasn't removed`,
                          description: inUse
                            ? "It can't be deleted. Archive it to take it out of this list and keep it with the task."
                            : err instanceof Error
                              ? err.message
                              : undefined,
                          variant: "destructive",
                          ...(inUse
                            ? {
                                action: {
                                  label: "Archive",
                                  onClick: () =>
                                    void archiveFileOnServer(
                                      record.file_id as string,
                                    ).then(() =>
                                      toast({
                                        title: `${record.filename} archived`,
                                      }),
                                    ),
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
