import {
  authorised,
  jsonBody,
  refreshSession,
  requestJson,
  requestPublic,
} from "@/api/backend/http";
import type { Registration, UserProfile } from "@/schemas/user";
import type { DmpDraft } from "@/types/dmp";
import type { FileRecord } from "@/types/file";
import type { PlanMode, Project } from "@/types/project";
import type { User } from "@/types/user";

interface List<T> {
  data: T[];
  has_more: boolean;
}

/** The server spells "not set" as null; the client's types leave it out. */
const withoutNulls = <T>(row: object): T =>
  Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== null),
  ) as T;

export interface Session {
  access_token: string;
  user: User;
}

const session = (raw: Session): Session => ({
  ...raw,
  user: withoutNulls<User>(raw.user),
});

export const sessionApi = {
  signIn: async (username: string, password: string) =>
    session(
      await requestPublic<Session>(
        "POST",
        "/auth/sessions",
        jsonBody({ username, password }),
      ),
    ),
  register: async (form: Registration) =>
    session(await requestPublic<Session>("POST", "/users", jsonBody(form))),
  restore: async () => session(await refreshSession<Session>()),
  signOut: () => requestPublic("DELETE", "/auth/sessions/current"),
  updateProfile: async (profile: UserProfile) =>
    withoutNulls<User>(
      await requestJson<User>("PATCH", "/users/me", jsonBody(profile)),
    ),
};

export const projectApi = {
  list: async (): Promise<Project[]> => {
    const all: Project[] = [];
    let after = "";
    for (;;) {
      const page = await requestJson<List<Project>>(
        "GET",
        `/projects?limit=100${after}`,
      );
      all.push(...page.data.map((row) => withoutNulls<Project>(row)));
      const last = page.data[page.data.length - 1];
      if (!page.has_more || !last) return all;
      after = `&starting_after=${last.project_id}`;
    }
  },
  create: async (input: { project_name: string; description?: string }) =>
    withoutNulls<Project>(
      await requestJson<Project>("POST", "/projects", jsonBody(input)),
    ),
};

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const remoteFiles = {
  list: async (projectId: string): Promise<FileRecord[]> =>
    (
      await requestJson<List<FileRecord & { archived_at?: Date | null }>>(
        "GET",
        `/files?project_id=${projectId}`,
      )
    ).data
      .filter((row) => !row.archived_at)
      .map((row) => withoutNulls<FileRecord>(row)),

  upload: async (input: {
    file: File;
    projectId: string;
    purpose: FileRecord["purpose"];
    signal?: AbortSignal;
  }): Promise<FileRecord> => {
    const { file } = input;
    const form = new FormData();
    form.append("purpose", input.purpose);
    // A computer without Word may not know what a .docx is, and the server
    // goes by the type it's told.
    form.append(
      "file",
      file.name.toLowerCase().endsWith(".docx")
        ? new File([file], file.name, { type: DOCX_MIME })
        : file,
    );
    return withoutNulls<FileRecord>(
      await requestJson<FileRecord>(
        "POST",
        `/projects/${input.projectId}/files`,
        { body: form, signal: input.signal },
      ),
    );
  },
  remove: (fileId: string) => requestJson("DELETE", `/files/${fileId}`),
  content: async (fileId: string) =>
    (await authorised(`/files/${fileId}/content`)).blob(),
};

export interface RemotePlan {
  dmp_id: string;
  project_id: string | null;
  status: "draft" | "pending" | "approved";
  plan_mode: PlanMode | null;
  active_version: number | null;
  created_at: Date;
  updated_at: Date;
  archived_at: Date | null;
  draft?: DmpDraft;
  draft_revision?: number;
}

export const planApi = {
  /** Summaries only, newest first; the server stops at 100. */
  list: (archived: boolean) =>
    requestJson<List<RemotePlan>>(
      "GET",
      `/dmps?limit=100${archived ? "&archived=true" : ""}`,
    ),
  get: (dmpId: string) => requestJson<RemotePlan>("GET", `/dmps/${dmpId}`),
  create: (projectId?: string) =>
    requestJson<RemotePlan>(
      "POST",
      "/dmps",
      jsonBody({ project_id: projectId }),
    ),
  saveDraft: (dmpId: string, revision: number, draft: DmpDraft) =>
    requestJson<{ draft_revision: number }>(
      "PUT",
      `/dmps/${dmpId}/draft`,
      jsonBody({ draft_revision: revision, draft }),
    ),
  archive: (dmpId: string) => requestJson("POST", `/dmps/${dmpId}/archive`),
  unarchive: (dmpId: string) => requestJson("POST", `/dmps/${dmpId}/unarchive`),
};
