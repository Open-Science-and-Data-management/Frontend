import { API_BASE_URL } from "@/config/api-mode";
import {
  currentSession,
  getSessionUserId,
  isCurrentSession,
} from "@/config/current-user";

/**
 * The one door to the backend: base URL, the access token, the refresh flow
 * and the error envelope, so no caller handles any of them itself.
 *
 * - The access token lives in memory only, never in localStorage. After a
 *   reload it's gone, and the first request gets a new one from the refresh
 *   cookie.
 * - A 401 for a missing or expired token triggers one refresh (shared by
 *   every request waiting on it), then one retry. If refreshing fails, the
 *   person is signed out.
 * - A request belongs to whoever was signed in when it was made. The refresh
 *   cookie is shared by every tab and may be someone else's by the time it's
 *   used, so a request is sent again only with its own person's token, and
 *   otherwise fails as `not_signed_in` (see `asSender`).
 * - Errors arrive as `{ error: { type, code, message, param } }` and are
 *   thrown as `ApiError`.
 */

export interface Session {
  object: "session";
  access_token: string;
  token_type?: string;
  expires_at: string;
  user: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly type?: string;
  readonly param?: string;
  /** The whole error object, for codes that carry more (e.g. draft_conflict). */
  readonly details: Record<string, unknown>;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    type?: string;
    param?: string;
    details?: Record<string, unknown>;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.type = init.type;
    this.param = init.param;
    this.details = init.details ?? {};
  }
}

/** The access token, and whose it is where that's known. */
let held: { token: string; userId?: string } | null = null;
/**
 * Signed out on this page: from then on the refresh cookie, if there is one,
 * is another tab's sign-in and not this page's to use.
 */
let signedOut = false;

const TAB_USER = "dmp-researcher/tab-user";
/** This tab's own storage: it outlives a reload, and other tabs can't write it. */
const tabStorage = (() => {
  try {
    return globalThis.sessionStorage as Storage | undefined;
  } catch {
    return undefined;
  }
})();
/**
 * Whether this tab's storage keeps what's written to it, tried on loading.
 * Where it doesn't, whose tab this is can't be told after a reload.
 */
const tabKeeps = (() => {
  const probe = "dmp-researcher/tab-probe";
  try {
    tabStorage!.setItem(probe, "1");
    const kept = tabStorage!.getItem(probe) === "1";
    tabStorage!.removeItem(probe);
    return kept;
  } catch {
    return false;
  }
})();
/**
 * Whose tab this is: the last to be signed in on it, who stays so until they
 * sign out here. Null for a new tab; undefined where the browser won't keep
 * it, so it can't be told.
 */
export const tabUserId = (): string | null | undefined => {
  if (!tabKeeps) return undefined;
  try {
    return tabStorage!.getItem(TAB_USER);
  } catch {
    return undefined;
  }
};
export const setTabUserId = (userId: string | null) => {
  try {
    if (userId === null) tabStorage?.removeItem(TAB_USER);
    else tabStorage?.setItem(TAB_USER, userId);
  } catch {
    /* Not kept: where writes are refused, a reload finds out and asks. */
  }
};

let refreshing: { session: number; run: Promise<Session | null> } | null = null;

let hooks: {
  /** A refresh produced a new session (its user may have changed). */
  onSession?: (session: Session) => void;
  /** Refreshing failed: the person has to sign in again. */
  onSignedOut?: () => void;
  /** This page's person is out: the browser is now someone else's. */
  onOtherAccount?: (session: Session) => void;
} = {};

export const configureHttp = (next: typeof hooks) => {
  hooks = next;
};

export const setAccessToken = (token: string | null, userId?: string) => {
  held = token === null ? null : { token, userId };
  if (userId !== undefined) setTabUserId(userId);
  signedOut = false;
};

/** Nothing more is sent for the person who was signed in. */
export const endSession = () => {
  held = null;
  signedOut = true;
};

export const getAccessToken = () => held?.token ?? null;

const url = (path: string, query?: Record<string, unknown>) => {
  const params = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  });
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
};

const toApiError = async (response: Response): Promise<ApiError> => {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const error = (body as { error?: Record<string, unknown> } | undefined)
    ?.error;
  const text = (key: string) =>
    typeof error?.[key] === "string" ? (error[key] as string) : undefined;
  return new ApiError({
    status: response.status,
    code: text("code") ?? `http_${response.status}`,
    message: text("message") ?? (response.statusText || "Request failed"),
    type: text("type"),
    param: text("param"),
    details: error,
  });
};

/**
 * Holds a lock shared by every tab of this browser while `run` goes, so two
 * tabs never send the same refresh token at once (audit F3). Without Web
 * Locks it just runs.
 */
const acrossTabs = <T>(run: () => Promise<T>): Promise<T> => {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  return locks ? locks.request("thai-dmp:auth-refresh", run) : run();
};

let lastTurn: Promise<unknown> = Promise.resolve();
interface Turn {
  own: AbortController;
  /** Runs it, once: now if it hasn't been, or gives the run there is. */
  go: () => Promise<unknown>;
  /** To be sent even when gone ahead of: a sign-out. */
  owed: boolean;
}
/** The turns not over yet, each to be given up on. */
const turns = new Set<Turn>();

/** How long a sign-in waits for the calls before it. */
export const TURN_PATIENCE_MS = 5000;
/** …and then for the sign-outs among them to be answered. */
const OWED_PATIENCE_MS = 2000;

/**
 * For the calls whose answer sets or clears the refresh cookie: one at a
 * time, in the order they were made, so a late answer to one person's never
 * replaces the cookie of whoever signed in after. Between tabs that takes
 * Web Locks (a secure origin); without them the order holds within the tab.
 * `run` must pass its signal on, so that a turn given up on can't still set
 * the cookie.
 */
export const inTurn = <T>(
  run: (signal: AbortSignal) => Promise<T>,
  { own = new AbortController(), owed = false } = {},
): Promise<T> => {
  let going: Promise<T> | undefined;
  const go = () => (going ??= run(own.signal));
  const mine: Turn = { own, go, owed };
  turns.add(mine);
  const turn = lastTurn
    .then(() => acrossTabs(go))
    .finally(() => turns.delete(mine));
  lastTurn = turn.catch(() => {});
  return turn;
};

/**
 * In turn too, but a server or tab that doesn't answer can't keep anyone from
 * signing in: after `TURN_PATIENCE_MS` the calls before it are cancelled and
 * it goes ahead. A sign-out among them is sent first even so, while the cookie
 * it ends is still the browser's, and given a little longer to be answered.
 *
 * A sign-in gone ahead of in this way fails, whatever its answer: cancelling
 * it doesn't promise that none comes, and it must not replace the newer one.
 */
export const soonInTurn = <T>(
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> => {
  const before = [...turns];
  const own = new AbortController();
  let going: Promise<T> | undefined;
  const go = () =>
    (going ??= run(own.signal).then((result) => {
      if (own.signal.aborted) throw new DOMException("Aborted", "AbortError");
      return result;
    }));
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const owed = before.filter((turn) => turn.owed);
      before.forEach((turn) => turn.owed || turn.own.abort());
      if (owed.length === 0) return go().then(resolve, reject);
      const last = setTimeout(
        () => owed.forEach((turn) => turn.own.abort()),
        OWED_PATIENCE_MS,
      );
      void Promise.allSettled(owed.map((turn) => turn.go())).then(() => {
        clearTimeout(last);
        go().then(resolve, reject);
      });
    }, TURN_PATIENCE_MS);
    inTurn(() => {
      clearTimeout(timer);
      return go();
    }, { own }).then(resolve, reject);
  });
};

/** Wait before asking again after `refresh_token_superseded`. */
export const SUPERSEDED_RETRY_MS = 750;

/**
 * How long a refresh may hold its turn, answer and all. Less than a sign-in
 * waits for it (`TURN_PATIENCE_MS`): the lock is let go first, so the answer
 * of one given up on (its headers not yet in) can't land after the sign-in's
 * and replace its cookie. The server may have rotated the token by then; if
 * so, this browser's session ends there, and that person signs in again.
 */
export const REFRESH_TIMEOUT_MS = 4000;

/** How long a sign-out may hold its turn, answer and all: as a refresh. */
export const SIGN_OUT_TIMEOUT_MS = 4000;

/**
 * How long a sign-in or sign-up may hold its turn, answer and all: as a
 * refresh. Given up on, the person tries again; the session the server may
 * have opened meanwhile is left to expire, no cookie of it kept.
 */
export const SIGN_IN_TIMEOUT_MS = 4000;

/** Given up on for want of an answer: a network failure, not a sign-out. */
const tookTooLong = () =>
  new ApiError({
    status: 0,
    code: "network",
    message: "The server took too long to answer. Please try again.",
  });

/** The failures `inTime` gave up on, to tell them from any other. */
const timeouts = new WeakSet<ApiError>();

/**
 * Runs one turn's request within `ms`: the turn's own signal or the time
 * limit, whichever comes first, aborts it, and `within` holds reading the
 * answer to the limit too. Given up on, it fails with a network error once
 * the request has seen the abort, so the turn (and the lock) is let go only
 * after that, and an answer that comes later can't set or clear the cookie.
 */
export const inTime = async <T>(
  turn: AbortSignal,
  ms: number,
  run: (
    signal: AbortSignal,
    within: <R>(reading: Promise<R>) => Promise<R>,
  ) => Promise<T>,
): Promise<T> => {
  const limit = new AbortController();
  const cut = () => limit.abort();
  turn.addEventListener("abort", cut);
  if (turn.aborted) cut();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    cut();
  }, ms);
  const { signal } = limit;
  const within = <R>(reading: Promise<R>) =>
    new Promise<R>((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      signal.addEventListener("abort", () => reject(signal.reason));
      reading.then(resolve, reject);
    });
  try {
    return await run(signal, within);
  } catch (err) {
    if (!timedOut) throw err;
    const error = tookTooLong();
    timeouts.add(error);
    throw error;
  } finally {
    clearTimeout(timer);
    turn.removeEventListener("abort", cut);
  }
};

const postRefresh = (signal: AbortSignal) =>
  fetch(url("/auth/refresh"), {
    method: "POST",
    credentials: "include",
    signal,
  });

/**
 * One refresh at a time: every request in this tab that needs it waits on
 * the same one, and tabs take turns. A tab that still sent the token another
 * tab had just rotated is told so, and asks once more with the cookie the
 * browser now holds.
 *
 * It's for the person signed in when it starts. Once that changes it's
 * neither sent nor its answer used, and whoever is in now gets their own.
 * An answer for someone else means another tab signed them in: a page in use
 * is signed out rather than turned into theirs, and so is one just loaded in
 * a tab that was someone's. In a tab of nobody's the page knows its person
 * only from what the browser remembered, so there the cookie decides.
 */
export const refreshSession = (): Promise<Session | null> => {
  const session = currentSession();
  if (refreshing?.session === session) return refreshing.run;
  const stale = () => !isCurrentSession(session);
  const run = (async () => {
    try {
      return await inTurn(async (turn) => {
        if (stale()) return null;
        return inTime(turn, REFRESH_TIMEOUT_MS, async (signal, within) => {
          // Nobody signed in on this page, and no telling whose tab it is: the
          // cookie may be anyone's, so it isn't taken (or used up) from here.
          if (!held && tabUserId() === undefined) return null;
          let response = await postRefresh(signal);
          if (
            response.status === 401 &&
            (await within(toApiError(response.clone()))).code ===
              "refresh_token_superseded"
          ) {
            // Give the other tab's Set-Cookie a moment to land first: the
            // server takes the old token once more as reuse and signs every
            // session out.
            await new Promise((resolve) => setTimeout(resolve, SUPERSEDED_RETRY_MS));
            if (stale()) return null;
            response = await postRefresh(signal);
          }
          if (!response.ok) return null;
          const renewed = (await within(response.json())) as Session;
          if (stale()) return null;
          const userId = renewed.user.user_id as string;
          const person = held ? getSessionUserId() : tabUserId();
          if (person !== null && userId !== person) {
            endSession();
            hooks.onOtherAccount?.(renewed);
            return null;
          }
          setAccessToken(renewed.access_token, userId);
          hooks.onSession?.(renewed);
          return renewed;
        });
      });
    } catch (err) {
      if (err instanceof ApiError && timeouts.has(err)) throw err;
      return null;
    } finally {
      if (refreshing?.session === session) refreshing = null;
    }
  })();
  refreshing = { session, run };
  return run;
};

/**
 * Whoever is signed in now, as the sender of one request: the only source of
 * a token for it. `token` is for sending now, `renew` for after a wait; both
 * throw `not_signed_in` rather than hand over anyone else's, so the request is
 * sent in this person's name or not at all.
 */
export const asSender = () => {
  const session = currentSession();
  const person = getSessionUserId();
  const ended = () =>
    new ApiError({
      status: 401,
      code: "not_signed_in",
      message: "Your session has ended. Please sign in again.",
    });
  return {
    /** Their token, or null when the page hasn't got one yet. */
    token: () => {
      const theirs = held?.userId === undefined || held.userId === person;
      if (signedOut || !theirs) throw ended();
      return getAccessToken();
    },
    /** A new token of theirs, or null when their session can't be renewed. */
    renew: async () => {
      if (!isCurrentSession(session)) throw ended();
      const renewed = await refreshSession();
      if (!isCurrentSession(session)) throw ended();
      return renewed?.access_token ?? null;
    },
    ended,
  };
};

const NEEDS_REFRESH = new Set(["token_expired", "not_signed_in"]);

export interface RequestOptions {
  query?: Record<string, unknown>;
  /** JSON-serialised unless it's FormData. */
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** `false` for the endpoints anyone may call (sign in, register…). */
  auth?: boolean;
  /** `blob` for file contents; JSON otherwise. */
  as?: "json" | "blob";
}

export const request = async <T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const {
    query,
    body,
    signal,
    headers = {},
    auth = true,
    as = "json",
  } = options;

  const send = (token: string | null) => {
    const isForm = body instanceof FormData;
    return fetch(url(path, query), {
      method,
      credentials: "include",
      signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && !isForm
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : isForm
            ? (body as FormData)
            : JSON.stringify(body),
    });
  };

  let response: Response;
  try {
    const sender = auth ? asSender() : null;
    // No token yet (e.g. after a reload): get one before asking. No session
    // to refresh means the person has to sign in again.
    const token = sender && (sender.token() ?? (await sender.renew()));
    if (sender && !token) {
      endSession();
      hooks.onSignedOut?.();
      throw sender.ended();
    }
    response = await send(token);
    if (sender && response.status === 401) {
      const error = await toApiError(response.clone());
      if (NEEDS_REFRESH.has(error.code)) {
        const renewed = await sender.renew();
        if (!renewed) {
          endSession();
          hooks.onSignedOut?.();
          throw error;
        }
        response = await send(renewed);
      }
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError({
      status: 0,
      code: "network",
      message:
        "Couldn't reach the server. Check your connection and try again.",
    });
  }

  if (!response.ok) throw await toApiError(response);
  if (as === "blob") return (await response.blob()) as T;
  if (response.status === 204) return undefined as T;
  let text: string;
  try {
    text = await response.text();
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError({
      status: 0,
      code: "network",
      message: "The connection dropped. Check your connection and try again.",
    });
  }
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError({
      status: response.status,
      code: "invalid_response",
      message: "The server sent a response the app couldn't read.",
    });
  }
};

export const http = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>("DELETE", path, options),
};
