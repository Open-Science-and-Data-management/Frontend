import { API_BASE } from "@/config/backend";
import { reviveTimestamps } from "@/store/persist";

/** A refused request, in the backend's error envelope. */
export class RequestError extends Error {
  constructor(
    /** 0 when the server never answered. */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly param?: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "RequestError";
  }
}

export const isStopped = (err: unknown) =>
  err instanceof DOMException && err.name === "AbortError";

let accessToken: string | null = null;
let refreshing: Promise<unknown> | null = null;
let sessionExpired: () => void = () => {};

/** Memory only: the refresh cookie is what survives a reload. */
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const onSessionExpired = (handler: () => void) => {
  sessionExpired = handler;
};

const parse = (text: string): unknown =>
  text ? JSON.parse(text, reviveTimestamps) : undefined;

const refusal = async (res: Response): Promise<RequestError> => {
  const unreachable = new RequestError(
    res.status >= 500 ? 0 : res.status,
    "server_error",
    "The server couldn't be reached. Check that it's running and try again.",
  );
  // A proxy with nothing behind it answers with a bare, empty 500.
  const text = await res.text().catch(() => "");
  try {
    const { error } = parse(text) as { error?: Record<string, unknown> };
    if (!error) return unreachable;
    const { code, message, param, ...extra } = error;
    return new RequestError(
      res.status,
      String(code ?? "server_error"),
      String(message ?? "Request failed"),
      typeof param === "string" ? param : undefined,
      extra,
    );
  } catch {
    return unreachable;
  }
};

const send = async (path: string, init: RequestInit) => {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  try {
    return await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "same-origin",
    });
  } catch (err) {
    if (isStopped(err)) throw err;
    throw new RequestError(
      0,
      "network",
      "Couldn't reach the server. Check that it's running and try again.",
    );
  }
};

/** A new access token from the refresh cookie; callers at once share one. */
export const refreshSession = <T>(): Promise<T> => {
  refreshing ??= (async () => {
    try {
      let res = await send("/auth/refresh", { method: "POST" });
      if (!res.ok) {
        const refused = await refusal(res);
        if (refused.code !== "refresh_token_superseded") throw refused;
        // Another tab has just renewed it; its cookie is ours too.
        await new Promise((resolve) => setTimeout(resolve, 400));
        res = await send("/auth/refresh", { method: "POST" });
        if (!res.ok) throw await refusal(res);
      }
      const session = parse(await res.text()) as { access_token: string };
      setAccessToken(session.access_token);
      return session;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing as Promise<T>;
};

/** Sends as the signed-in person, renewing an expired token once. */
export const authorised = async (
  path: string,
  init: RequestInit = {},
): Promise<Response> => {
  let res = await send(path, init);
  if (res.status === 401) {
    try {
      await refreshSession();
    } catch (err) {
      if (err instanceof RequestError && err.status === 401) sessionExpired();
      throw err;
    }
    res = await send(path, init);
  }
  if (!res.ok) throw await refusal(res);
  return res;
};

export const jsonBody = (body: unknown): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const requestJson = async <T>(
  method: string,
  path: string,
  init: RequestInit = {},
): Promise<T> =>
  parse(await (await authorised(path, { ...init, method })).text()) as T;

/** For signing in and up, where a 401 is an answer, not an expired token. */
export const requestPublic = async <T>(
  method: string,
  path: string,
  init: RequestInit = {},
): Promise<T> => {
  const res = await send(path, { ...init, method });
  if (!res.ok) throw await refusal(res);
  return parse(await res.text()) as T;
};

/** Each server-sent event's JSON payload, in order. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<Record<string, unknown>> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = done ? "" : (frames.pop() ?? "");
    for (const frame of frames) {
      const data = frame
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (data) yield parse(data) as Record<string, unknown>;
    }
    if (done) return;
  }
}
