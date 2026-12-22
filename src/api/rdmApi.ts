import { ApiError, http } from "@/api/http";
import { rdmSyncSchema, type RdmSync } from "@/schemas/rdm";

export const NOTHING_TO_SEND = "nothing_to_send";
export type NothingToSend = typeof NOTHING_TO_SEND;

const rdmPath = (dmpId: string) => `/dmps/${encodeURIComponent(dmpId)}/rdm`;

const isPlanNotInForce = (err: unknown) =>
  err instanceof ApiError &&
  err.status === 409 &&
  err.code === "plan_not_in_force";

export const getRdmSync = async (dmpId: string): Promise<RdmSync> =>
  rdmSyncSchema.parse(await http.get<unknown>(rdmPath(dmpId)));

export const requestRdmSync = async (
  dmpId: string,
): Promise<RdmSync | NothingToSend> => {
  try {
    return rdmSyncSchema.parse(
      await http.post<unknown>(`${rdmPath(dmpId)}/sync`),
    );
  } catch (err) {
    if (isPlanNotInForce(err)) return NOTHING_TO_SEND;
    throw err;
  }
};
