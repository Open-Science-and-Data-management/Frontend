import { streamAiAction } from "@/api/aiStream";
import { ApiError, http } from "@/api/http";
import type { DccAnswer, DccSuggestion } from "@/config/dcc/types";
import { storageKey } from "@/store/persist";

/**
 * The one place that decides where DCC answers live.
 *
 * - `server`: the backend has `/dmps/:id/dcc`.
 * - `local`: the backend answered 404 `not_found_error` (no such route), so
 *   answers sit in localStorage under `storageKey("dcc/<id>")`.
 * - `memory`: localStorage itself is unusable (private mode, quota), so
 *   answers sit in a module-level Map and are lost on reload.
 *
 * The mode is decided once per session. When it is `server` and an earlier
 * session left answers in localStorage, they are moved up once.
 */

export type DccMode = "server" | "local" | "memory";

export type DccRecord = {
  answers: DccAnswer[];
  suggestions: DccSuggestion[];
  mode: DccMode;
};

type ServerRecord = {
  answers?: DccAnswer[];
  suggestions?: DccSuggestion[];
};

let mode: DccMode | null = null;
const memory = new Map<string, DccAnswer[]>();
const migrations = new Map<string, Promise<DccAnswer[]>>();
const loads = new Map<string, Promise<DccRecord>>();

export const resetDccModeForTests = () => {
  mode = null;
  memory.clear();
  migrations.clear();
  loads.clear();
};

const path = (dmpId: string, itemId?: string) => {
  const base = `/dmps/${encodeURIComponent(dmpId)}/dcc`;
  return itemId === undefined ? base : `${base}/${encodeURIComponent(itemId)}`;
};

const key = (dmpId: string) => storageKey("dcc/" + dmpId);

const isMissingRoute = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 404 &&
  error.code === "not_found_error";

const storageWorks = () => {
  try {
    const probe = storageKey("dcc-probe");
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
};

/** Reads localStorage; throws if storage itself is unusable. */
const readStored = (dmpId: string): DccAnswer[] => {
  const raw = localStorage.getItem(key(dmpId));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DccAnswer[]) : [];
  } catch {
    return [];
  }
};

/** Writes to localStorage; on failure moves the session to memory. */
const writeStored = (dmpId: string, answers: DccAnswer[]) => {
  if (mode !== "memory") {
    try {
      if (answers.length === 0) localStorage.removeItem(key(dmpId));
      else localStorage.setItem(key(dmpId), JSON.stringify(answers));
      return;
    } catch {
      if (mode === "local") mode = "memory";
    }
  }
  memory.set(dmpId, answers);
};

const readLocal = (dmpId: string): DccAnswer[] => {
  if (mode !== "memory") {
    try {
      return readStored(dmpId);
    } catch {
      mode = "memory";
    }
  }
  return memory.get(dmpId) ?? [];
};

const upsert = (answers: DccAnswer[], answer: DccAnswer) => [
  ...answers.filter((a) => a.item_id !== answer.item_id),
  answer,
];

/**
 * Pushes local answers the server doesn't have, then drops the local key.
 * One promise per plan, so concurrent loads migrate once.
 */
const migrate = (dmpId: string, serverAnswers: DccAnswer[]) => {
  const running = migrations.get(dmpId);
  if (running) return running;

  const run = (async () => {
    const known = new Set(serverAnswers.map((a) => a.item_id));
    let stored: DccAnswer[] = [];
    try {
      stored = readStored(dmpId);
    } catch {
      /* storage unusable: nothing to migrate */
    }
    const pending = stored.filter((a) => !known.has(a.item_id));
    if (pending.length === 0) {
      try {
        localStorage.removeItem(key(dmpId));
      } catch {
        /* nothing to clean */
      }
      return serverAnswers;
    }
    const merged = [...serverAnswers];
    const failed: DccAnswer[] = [];
    for (const answer of pending) {
      try {
        merged.push(await http.put<DccAnswer>(path(dmpId, answer.item_id), answer));
      } catch {
        failed.push(answer);
      }
    }
    // Anything that didn't make it stays local for the next load.
    if (failed.length === 0) {
      try {
        localStorage.removeItem(key(dmpId));
      } catch {
        /* nothing to clean */
      }
    } else {
      try {
        localStorage.setItem(key(dmpId), JSON.stringify(failed));
      } catch {
        /* keep what we have */
      }
    }
    return merged;
  })().finally(() => {
    migrations.delete(dmpId);
  });

  migrations.set(dmpId, run);
  return run;
};

const hasStored = (dmpId: string) => {
  try {
    return localStorage.getItem(key(dmpId)) !== null;
  } catch {
    return false;
  }
};

const loadOnce = async (dmpId: string): Promise<DccRecord> => {
  if (mode === null || mode === "server") {
    try {
      const rec = await http.get<ServerRecord>(path(dmpId));
      mode = "server";
      let answers = rec.answers ?? [];
      if (hasStored(dmpId) || migrations.has(dmpId)) {
        answers = await migrate(dmpId, answers);
      }
      return { answers, suggestions: rec.suggestions ?? [], mode: "server" };
    } catch (error) {
      if (mode === "server" || !isMissingRoute(error)) throw error;
      mode = storageWorks() ? "local" : "memory";
    }
  }
  return { answers: readLocal(dmpId), suggestions: [], mode: mode as DccMode };
};

/** One in-flight load per plan: an overlapping call gets the same result. */
const load = (dmpId: string): Promise<DccRecord> => {
  const running = loads.get(dmpId);
  if (running) return running;
  const run = loadOnce(dmpId).finally(() => {
    loads.delete(dmpId);
  });
  loads.set(dmpId, run);
  return run;
};

const save = async (dmpId: string, answer: DccAnswer): Promise<DccAnswer> => {
  if (mode === "server") {
    return http.put<DccAnswer>(path(dmpId, answer.item_id), answer);
  }
  writeStored(dmpId, upsert(readLocal(dmpId), answer));
  return answer;
};

const clear = async (dmpId: string, itemId: string): Promise<void> => {
  if (mode === "server") {
    await http.delete<void>(path(dmpId, itemId));
    return;
  }
  writeStored(
    dmpId,
    readLocal(dmpId).filter((a) => a.item_id !== itemId),
  );
};

/** The mode this session settled on, or null before the first load. */
const currentMode = (): DccMode | null => mode;

/**
 * Asks the AI for options and a recommendation per item. Only the server can
 * do this; in `local` or `memory` mode it returns `[]` without a request.
 * Anything but `{ suggestions: [...] }` in the first proposal gives `[]`.
 */
const suggest = async (
  dmpId: string,
  signal?: AbortSignal,
): Promise<DccSuggestion[]> => {
  if (mode !== "server") return [];
  const result = await streamAiAction(
    "/dmps/" + encodeURIComponent(dmpId) + "/ai/dcc-options",
    {},
    { signal },
  );
  const first = result.proposals[0];
  if (typeof first !== "object" || first === null) return [];
  const list = (first as { suggestions?: unknown }).suggestions;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (s): s is DccSuggestion =>
      typeof s === "object" &&
      s !== null &&
      typeof (s as { item_id?: unknown }).item_id === "string",
  );
};

export const dccApi = { load, save, clear, currentMode, suggest };
