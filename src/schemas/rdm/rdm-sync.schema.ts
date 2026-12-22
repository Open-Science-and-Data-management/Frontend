import { z } from "zod";
import { isWebUrl } from "../shared/web-url";

export const RdmSyncStatus = z.enum([
  "not_queued",
  "queued",
  "sending",
  "synced",
  "failed",
]);

const linkSafeToOpen = z
  .string()
  .nullable()
  .transform((url) => (url !== null && isWebUrl(url) ? url : null));

export const rdmSyncSchema = z.object({
  object: z.literal("rdm_sync"),
  dmp_id: z.string().min(1),
  status: RdmSyncStatus,
  version_number: z.number().int().nullable(),
  synced_version: z.number().int().nullable(),
  attempts: z.number().int().nonnegative(),
  max_attempts: z.number().int().positive(),
  next_attempt_at: z.string().nullable(),
  last_error: z.string().nullable(),
  rdm_url: linkSafeToOpen,
  synced_at: z.string().nullable(),
  worker_enabled: z.boolean(),
});

export type RdmSync = z.infer<typeof rdmSyncSchema>;
export type RdmSyncStatus = z.infer<typeof RdmSyncStatus>;
