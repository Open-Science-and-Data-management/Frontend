import { streamAiAction } from "@/api/aiStream";
import { ApiError, http } from "@/api/http";
import {
  currentSession,
  getSessionUserId,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";
import type { DccAnswer, DccSuggestion } from "@/config/dcc/types";
import { storageKey } from "@/store/persist";

/**
 * The one place that decides where DCC answers live.
 *
 * - `server`: the backend has `/dmps/:id/dcc`.
 * - `local`: the backend answered 404 `not_found_error` (no such route), so
 *   answers sit in localStorage, per person and plan, under
 *   `storageKey("dcc/<userId>/<dmpId>")` as `{ v: 1, at, answers }`, and
 *   are kept for a week after the last save.
 * - `memory`: localStorage itself is unusable (private mode, quota), so
 *   answers sit in a module-level Map, per person and plan, and are lost on
 *   reload or a change of person.
 *
 * The mode is decided once per page: it's what the backend can do, not who
 * is signed in. When it is `server` and answers were left on the device,
 * this person's own are moved up once.
 *
 * Answers on the device belong to whoever gave them (Phase 9): nobody else
 * reads, takes or sends them, and work started for one person (a load, a
 * migration) has no effect once someone else has signed in.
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

/** How long answers kept on the device last after the last save. */
export const DCC_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let mode: DccMode | null = null;
/** Memory mode's answers, by `<userId>/<dmpId>`. */
const memory = new Map<string, DccAnswer[]>();
/**
 * Running migrations and loads, by `<session>/<dmpId>`: a new session never
 * finds the last one's, even one whose promise settles later.
 */
const migrations = new Map<string, Promise<DccAnswer[]>>();
const loads = new Map<string, Promise<DccRecord>>();

export const resetDccModeForTests = () => {
  mode = null;
  memory.clear();
  migrations.clear();
  loads.clear();
};

// What one person had in memory is gone when someone else signs in. Work
// still running checks the session itself, as a promise already out can
// settle later.
onSessionChange(() => memory.clear());

/** Thrown by work whose session ended: its result is for nobody. */
class StaleDccSession extends Error {
  constructor() {
    super("Someone else signed in; this DCC work was for the last session.");
  }
}

const path = (dmpId: string, itemId?: string) => {
  const base = `/dmps/${encodeURIComponent(dmpId)}/dcc`;
  return itemId === undefined ? base : `${base}/${encodeURIComponent(itemId)}`;
};

const ownKey = (userId: string, dmpId: string) =>
  storageKey(`dcc/${userId}/${dmpId}`);
/** Before Phase 9: one key per plan, whoever answered. Read only to move. */
const legacyKey = (dmpId: string) => storageKey(`dcc/${dmpId}`);
const memoryKey = (userId: string, dmpId: string) => `${userId}/${dmpId}`;
/** What this person has moved off the old key, per plan (F9-1). */
const adoptedKey = (userId: string, dmpId: string) =>
  storageKey(`dcc-adopted/${userId}/${dmpId}`);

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

const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");

/** An answer as `DccAnswer` describes it; anything else is left out. */
const isAnswer = (value: unknown): value is DccAnswer => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const a = value as Record<string, unknown>;
  return (
    isNonEmptyString(a.item_id) &&
    (a.status === "answered" || a.status === "skipped") &&
    isStringList(a.option_ids) &&
    (a.other_text === undefined || typeof a.other_text === "string") &&
    (a.dataset_ids === undefined || isStringList(a.dataset_ids)) &&
    isNonEmptyString(a.answered_by) &&
    typeof a.answered_at === "string" &&
    ISO_TIMESTAMP.test(a.answered_at) &&
    !Number.isNaN(Date.parse(a.answered_at))
  );
};

/** This person's own, well-formed answers in `list`. */
const ownAnswers = (list: unknown[], userId: string): DccAnswer[] =>
  list.filter((a): a is DccAnswer => isAnswer(a) && a.answered_by === userId);

/**
 * `adopted`: items moved off the old shared key, written in the same step
 * as the moved answers (F9-1). Kept while the old key may still hold them,
 * also past the week and with no answers left.
 */
type Stored = { v: 1; at: number; answers: unknown[]; adopted?: unknown };

const isStored = (value: unknown): value is Stored => {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    s.v === 1 &&
    typeof s.at === "number" &&
    Number.isFinite(s.at) &&
    Array.isArray(s.answers)
  );
};

/**
 * This person's answers kept for a plan: [] when there are none, they're a
 * week old, or what's there can't be read. Throws only if storage itself is
 * unusable.
 */
const readStored = (userId: string, dmpId: string): DccAnswer[] => {
  const key = ownKey(userId, dmpId);
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isStored(parsed)) return [];
  if (Date.now() - parsed.at >= DCC_TTL_MS) {
    // The answers go; the record of what moved stays while it's needed.
    const adopted = isStringList(parsed.adopted) ? parsed.adopted : [];
    try {
      if (adopted.length === 0) localStorage.removeItem(key);
      else if (parsed.answers.length > 0) {
        const kept: Stored = { v: 1, at: parsed.at, answers: [], adopted };
        localStorage.setItem(key, JSON.stringify(kept));
      }
    } catch {
      /* left as it is */
    }
    return [];
  }
  return ownAnswers(parsed.answers, userId);
};

/**
 * Items this person moved off the old key, as recorded with their answers:
 * whatever the age of those answers. [] when there's no such record.
 */
const keptAdopted = (userId: string, dmpId: string): string[] => {
  const raw = localStorage.getItem(ownKey(userId, dmpId));
  if (raw === null) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isStored(parsed) && isStringList(parsed.adopted)
      ? parsed.adopted
      : [];
  } catch {
    return [];
  }
};

/**
 * Keeps this person's answers for a plan; the week starts again. The record
 * of what moved off the old key is kept as it was unless `adopted` is given.
 */
const storeAnswers = (
  userId: string,
  dmpId: string,
  answers: DccAnswer[],
  adopted: string[] = keptAdopted(userId, dmpId),
) => {
  const key = ownKey(userId, dmpId);
  if (answers.length === 0 && adopted.length === 0)
    localStorage.removeItem(key);
  else {
    const value: Stored = { v: 1, at: Date.now(), answers };
    if (adopted.length > 0) value.adopted = adopted;
    localStorage.setItem(key, JSON.stringify(value));
  }
};

/** The record of what moved is no longer needed: the old key is clean. */
const dropAdopted = (userId: string, dmpId: string) => {
  const key = ownKey(userId, dmpId);
  const raw = localStorage.getItem(key);
  if (raw === null) return;
  const parsed = JSON.parse(raw) as unknown;
  if (!isStored(parsed) || parsed.adopted === undefined) return;
  if (parsed.answers.length === 0) localStorage.removeItem(key);
  else {
    const value: Stored = { v: 1, at: parsed.at, answers: parsed.answers };
    localStorage.setItem(key, JSON.stringify(value));
  }
};

/** Writes to localStorage; on failure moves the session to memory. */
const writeStored = (userId: string, dmpId: string, answers: DccAnswer[]) => {
  if (mode !== "memory") {
    try {
      storeAnswers(userId, dmpId, answers);
      return;
    } catch {
      if (mode === "local") mode = "memory";
    }
  }
  memory.set(memoryKey(userId, dmpId), answers);
};

const readLocal = (userId: string, dmpId: string): DccAnswer[] => {
  if (mode !== "memory") {
    try {
      return readStored(userId, dmpId);
    } catch {
      mode = "memory";
    }
  }
  return memory.get(memoryKey(userId, dmpId)) ?? [];
};

/**
 * Which items this person has moved off the old shared key for a plan, kept
 * apart from their answers and with no expiry: an answer they cleared, or
 * one past its week, is never taken from the old key again (F9-1). [] when
 * there's none or it can't be read; throws only if storage is unusable.
 */
const readMarker = (userId: string, dmpId: string): string[] => {
  const raw = localStorage.getItem(adoptedKey(userId, dmpId));
  if (raw === null) return [];
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; items?: unknown };
    return parsed?.v === 1 && isStringList(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
};

/**
 * Everything recorded as moved off the old key: the marker's items and
 * those recorded with this person's answers, which hold when the marker
 * couldn't be written and the move couldn't be put back either.
 */
const readAdopted = (userId: string, dmpId: string): string[] => [
  ...new Set([...readMarker(userId, dmpId), ...keptAdopted(userId, dmpId)]),
];

/** One answer per item: the latest given (the later one on a tie). */
const latestPerItem = (list: DccAnswer[]): DccAnswer[] => {
  const byItem = new Map<string, DccAnswer>();
  for (const answer of list) {
    const seen = byItem.get(answer.item_id);
    if (!seen || Date.parse(answer.answered_at) >= Date.parse(seen.answered_at))
      byItem.set(answer.item_id, answer);
  }
  return [...byItem.values()];
};

/** Puts this person's key back as it was (`raw`, or none). */
const putBack = (userId: string, dmpId: string, raw: string | null) => {
  try {
    if (raw === null) localStorage.removeItem(ownKey(userId, dmpId));
    else localStorage.setItem(ownKey(userId, dmpId), raw);
  } catch {
    /* as it is: the next load tries again */
  }
};

/**
 * Moves this person's own answers from the shared pre-Phase 9 key to their
 * own key. Only well-formed answers given by them move, one per item (the
 * latest); an answer already under their own key wins over the old copy.
 *
 * In this order, so that a failure loses nothing: their key is written,
 * with the record of what moved in the same step, and read back; then the
 * marker of what moved is written and read back, or
 * their key is put back as it was and nothing counts as moved; only then
 * does the old key lose what moved, and the marker goes once the old key
 * holds none of it. Everything else on the old key stays as it was.
 */
const adoptLegacy = (userId: string, dmpId: string) => {
  let entries: unknown;
  try {
    const raw = localStorage.getItem(legacyKey(dmpId));
    if (raw === null) return;
    entries = JSON.parse(raw);
  } catch {
    return; // unreadable: left as it is
  }
  if (!Array.isArray(entries)) return;
  const mine = ownAnswers(entries, userId);
  if (mine.length === 0) return;
  try {
    let adopted = readAdopted(userId, dmpId);
    const fresh = latestPerItem(
      mine.filter((a) => !adopted.includes(a.item_id)),
    );
    if (fresh.length > 0) {
      const before = localStorage.getItem(ownKey(userId, dmpId));
      const kept = readStored(userId, dmpId);
      const have = new Set(kept.map((a) => a.item_id));
      const merged = [...kept, ...fresh.filter((a) => !have.has(a.item_id))];
      const moved = [...new Set([...adopted, ...fresh.map((a) => a.item_id)])];
      storeAnswers(userId, dmpId, merged, moved);
      const held = new Set(readStored(userId, dmpId).map((a) => a.item_id));
      // One write holds the answers and the record of what moved: if the
      // answers are there, so is the record.
      if (!merged.every((a) => held.has(a.item_id))) return;
      let marked = false;
      try {
        localStorage.setItem(
          adoptedKey(userId, dmpId),
          JSON.stringify({ v: 1, items: moved }),
        );
        const back = readMarker(userId, dmpId);
        marked = moved.every((id) => back.includes(id));
      } catch {
        /* not marked */
      }
      if (!marked) {
        putBack(userId, dmpId, before);
        return;
      }
      adopted = moved;
    }
    const isMoved = (e: unknown) =>
      isAnswer(e) && e.answered_by === userId && adopted.includes(e.item_id);
    const rest = entries.filter((e) => !isMoved(e));
    if (rest.length === 0) localStorage.removeItem(legacyKey(dmpId));
    else localStorage.setItem(legacyKey(dmpId), JSON.stringify(rest));
    const after = localStorage.getItem(legacyKey(dmpId));
    const left = after === null ? [] : (JSON.parse(after) as unknown);
    if (!Array.isArray(left) || !left.some(isMoved)) {
      localStorage.removeItem(adoptedKey(userId, dmpId));
      dropAdopted(userId, dmpId);
    }
  } catch {
    /* the old key stays as it was, for the next load */
  }
};

const upsert = (answers: DccAnswer[], answer: DccAnswer) => [
  ...answers.filter((a) => a.item_id !== answer.item_id),
  answer,
];

/**
 * Pushes this person's answers kept on the device that the server doesn't
 * have, then drops what made it. One promise per session and plan, so
 * concurrent loads migrate once. Stops, changing nothing more, once
 * someone else signs in.
 */
const migrate = (
  dmpId: string,
  userId: string,
  session: number,
  serverAnswers: DccAnswer[],
) => {
  const id = `${session}/${dmpId}`;
  const running = migrations.get(id);
  if (running) return running;
  const stale = () => !isCurrentSession(session);

  const run = (async () => {
    const known = new Set(serverAnswers.map((a) => a.item_id));
    let stored: DccAnswer[] = [];
    try {
      stored = readStored(userId, dmpId);
    } catch {
      /* storage unusable: nothing to migrate */
    }
    const pending = stored.filter((a) => !known.has(a.item_id));
    if (pending.length === 0) {
      try {
        localStorage.removeItem(ownKey(userId, dmpId));
      } catch {
        /* nothing to clean */
      }
      return serverAnswers;
    }
    const merged = [...serverAnswers];
    const failed: DccAnswer[] = [];
    for (const answer of pending) {
      let saved: DccAnswer;
      try {
        saved = await http.put<DccAnswer>(path(dmpId, answer.item_id), answer);
      } catch {
        if (stale()) throw new StaleDccSession();
        failed.push(answer);
        continue;
      }
      if (stale()) throw new StaleDccSession();
      merged.push(saved);
    }
    // Anything that didn't make it stays on the device for the next load.
    try {
      storeAnswers(userId, dmpId, failed);
    } catch {
      /* keep what we have */
    }
    return merged;
  })().finally(() => {
    if (migrations.get(id) === run) migrations.delete(id);
  });

  migrations.set(id, run);
  return run;
};

const hasStored = (userId: string, dmpId: string) => {
  try {
    return localStorage.getItem(ownKey(userId, dmpId)) !== null;
  } catch {
    return false;
  }
};

const loadOnce = async (
  dmpId: string,
  userId: string | null,
  session: number,
): Promise<DccRecord> => {
  const stale = () => !isCurrentSession(session);
  if (mode === null || mode === "server") {
    try {
      const rec = await http.get<ServerRecord>(path(dmpId));
      if (stale()) throw new StaleDccSession();
      mode = "server";
      let answers = rec.answers ?? [];
      if (userId) {
        adoptLegacy(userId, dmpId);
        if (hasStored(userId, dmpId) || migrations.has(`${session}/${dmpId}`)) {
          answers = await migrate(dmpId, userId, session, answers);
        }
      }
      return { answers, suggestions: rec.suggestions ?? [], mode: "server" };
    } catch (error) {
      // A stale session's error isn't a missing route: it goes on up too.
      if (mode === "server" || !isMissingRoute(error)) throw error;
      mode = storageWorks() ? "local" : "memory";
    }
  }
  if (stale()) throw new StaleDccSession();
  if (!userId) return { answers: [], suggestions: [], mode: mode as DccMode };
  adoptLegacy(userId, dmpId);
  return {
    answers: readLocal(userId, dmpId),
    suggestions: [],
    mode: mode as DccMode,
  };
};

/**
 * One in-flight load per session and plan: an overlapping call in the same
 * session gets the same result; someone signed in since asks for themselves.
 */
const load = (dmpId: string): Promise<DccRecord> => {
  const session = currentSession();
  const id = `${session}/${dmpId}`;
  const running = loads.get(id);
  if (running) return running;
  const run = loadOnce(dmpId, getSessionUserId(), session).finally(() => {
    if (loads.get(id) === run) loads.delete(id);
  });
  loads.set(id, run);
  return run;
};

/** Who answers are kept for now; nobody signed in keeps nothing. */
const keeper = (answer?: DccAnswer): string => {
  const userId = getSessionUserId();
  if (!userId) throw new Error("Nobody is signed in: DCC answers aren't kept.");
  if (answer && answer.answered_by !== userId)
    throw new Error("A DCC answer is kept only for the person who gave it.");
  return userId;
};

/**
 * A request for the person signed in when it was sent: once someone else
 * has signed in, its outcome, success or failure, is theirs no more.
 */
const asSent = async <T>(request: () => Promise<T>): Promise<T> => {
  const session = currentSession();
  let result: T;
  try {
    result = await request();
  } catch (error) {
    if (!isCurrentSession(session)) throw new StaleDccSession();
    throw error;
  }
  if (!isCurrentSession(session)) throw new StaleDccSession();
  return result;
};

const save = async (dmpId: string, answer: DccAnswer): Promise<DccAnswer> => {
  // In every mode: nothing is kept or sent for nobody, or in another's name.
  const userId = keeper(answer);
  if (mode === "server") {
    return asSent(() =>
      http.put<DccAnswer>(path(dmpId, answer.item_id), answer),
    );
  }
  writeStored(userId, dmpId, upsert(readLocal(userId, dmpId), answer));
  return answer;
};

const clear = async (dmpId: string, itemId: string): Promise<void> => {
  const userId = keeper();
  if (mode === "server") {
    await asSent(() => http.delete<void>(path(dmpId, itemId)));
    return;
  }
  writeStored(
    userId,
    dmpId,
    readLocal(userId, dmpId).filter((a) => a.item_id !== itemId),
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
