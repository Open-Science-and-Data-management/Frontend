import type { FileRecord } from "@/types/file";
import { remoteFiles } from "@/api/backend/resources";
import { backendEnabled } from "@/config/backend";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const makeId = () => Math.random().toString(36).substring(2, 10);

// Stand-in for object storage. Real blobs live only for this session — a
// backend would return a durable URL instead. Keyed by file_id.
const blobStore = new Map<string, File>();

const detectFileType = (filename: string): FileRecord["file_type"] => {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".pdf")) return "pdf";
  return "other";
};

export interface UploadFileInput {
  file: File;
  projectId: string;
  uploadedBy: string;
  purpose: FileRecord["purpose"];
  signal?: AbortSignal;
}

export const fileApi = {
  upload: async ({
    file,
    projectId,
    uploadedBy,
    purpose,
    signal,
  }: UploadFileInput): Promise<FileRecord> => {
    if (backendEnabled)
      return remoteFiles.upload({ file, projectId, purpose, signal });
    await delay(700);

    const file_id = makeId();
    blobStore.set(file_id, file);

    return {
      file_id,
      project_id: projectId,
      uploaded_by: uploadedBy,
      filename: file.name,
      file_type: detectFileType(file.name),
      purpose,
      metadata: { byte_size: file.size, mime_type: file.type || undefined },
      uploaded_at: new Date(),
    };
  },

  remove: async (fileId: string): Promise<void> => {
    if (backendEnabled) {
      await remoteFiles.remove(fileId);
      return;
    }
    await delay(300);
    blobStore.delete(fileId);
  },

  // Returns a blob URL, or null for demo records with no contents behind them.
  getDownloadUrl: async (fileId: string): Promise<string | null> => {
    const blob = backendEnabled
      ? await remoteFiles.content(fileId)
      : blobStore.get(fileId);
    return blob ? URL.createObjectURL(blob) : null;
  },
};
