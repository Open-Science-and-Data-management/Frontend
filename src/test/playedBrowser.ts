import { vi } from "vitest";
import { storageKey } from "@/store/persist";

/**
 * For tests: one browser with several tabs, against a server that knows
 * ordinary requests by their access token, and refresh and sign-out only by
 * the cookie every tab shares. Each tab is its own copy of the app's modules
 * with its own `sessionStorage`; only `fetch` (and Web Locks) are played.
 */

export interface Sent {
  call: string;
  /** Whose access token it carried. */
  as: string | null;
  /** The refresh cookie it carried. */
  cookie: string | null;
}
interface Hold {
  call: string;
  there: () => void;
  gate: Promise<void>;
}

export const whose = (token: string | null) => token?.split(":")[1] ?? null;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const refuse = (code: string) => json({ error: { code, message: code } }, 401);
const cancelled = () => new DOMException("Aborted", "AbortError");
const AI_QUOTA = {
  object: "ai_quota",
  limit: 100_000,
  used: 2_500,
  remaining: 97_500,
  resets_at: "2027-01-01T00:00:00.000Z",
};

/** One tab's `sessionStorage`; a duplicated tab starts with a copy. */
const tabStorage = (from?: Map<string, string>) => {
  const kept = new Map(from);
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
type TabStorage = ReturnType<typeof tabStorage>;

export const playBrowser = () => {
  const refreshTokens = new Map<string, { who: string; good: boolean }>();
  const expired = new Set<string>();
  const holds: Hold[] = [];
  let issued = 0;
  const browser = {
    sent: [] as Sent[],
    cookie: null as string | null,
    /** Whether the cookie the browser holds would still get a session. */
    alive: (cookie: string | null) =>
      cookie !== null && refreshTokens.get(cookie)?.good === true,
    /** `who` has a session on the server, whatever the browser holds. */
    hasSession: (who: string) =>
      [...refreshTokens.values()].some((t) => t.who === who && t.good),
    sentTo: (path: string) => browser.sent.filter((s) => s.call.endsWith(path)),
    expire: (who: string) => {
      for (let n = 1; n <= issued; n++) expired.add(`access:${who}:${n}`);
    },
    /** The next such request is served, and its answer kept on the way. */
    hold: (call: string) => {
      let there!: () => void;
      let letGo!: () => void;
      const arrived = new Promise<void>((r) => (there = r));
      holds.push({ call, there, gate: new Promise<void>((r) => (letGo = r)) });
      return { arrived, letGo };
    },
    /** Tabs take turns; `keep` holds the turn until the answer is called. */
    withLocks: () => {
      let last: Promise<unknown> = Promise.resolve();
      const request = <T>(_name: string, run: () => Promise<T>): Promise<T> => {
        const turn = last.then(run);
        last = turn.catch(() => {});
        return turn;
      };
      vi.stubGlobal("navigator", { ...navigator, locks: { request } });
      return {
        keep: () => {
          let free!: () => void;
          void request("other tab", () => new Promise<void>((r) => (free = r)));
          return () => free();
        },
      };
    },
    remembered: () => localStorage.getItem(storageKey("auth")),
    openTab: (storage?: TabStorage) => loadTab(storage ?? tabStorage()),
    reload: (tab: { storage: TabStorage }) => loadTab(tab.storage),
    duplicate: (tab: { storage: TabStorage }) =>
      loadTab(tabStorage(tab.storage.kept)),
  };

  const open = (who: string) => {
    const n = ++issued;
    refreshTokens.set(`refresh:${who}:${n}`, { who, good: true });
    const user = { user_id: who, username: who, name: who, role: "chief" };
    return {
      response: json({ access_token: `access:${who}:${n}`, user }),
      setCookie: `refresh:${who}:${n}`,
    };
  };
  const serve = (
    call: string,
    token: string | null,
    body: { username?: string; password?: string },
  ): { response: Response; setCookie?: string | null } => {
    const held = browser.cookie ? refreshTokens.get(browser.cookie) : undefined;
    switch (call) {
      case "POST /auth/sessions":
        return body.password === "wrong"
          ? { response: refuse("invalid_credentials") }
          : open(body.username!);
      case "DELETE /auth/sessions/current":
        if (held) held.good = false;
        return { response: json({ deleted: true }), setCookie: null };
      case "POST /auth/refresh":
        if (!held?.good) return { response: refuse("refresh_token_invalid") };
        held.good = false;
        return open(held.who);
      case "GET /ai/quota":
        return {
          response:
            token && !expired.has(token)
              ? json(AI_QUOTA)
              : refuse("token_expired"),
        };
      default:
        return {
          response:
            token && !expired.has(token)
              ? json({ served: whose(token) })
              : refuse("token_expired"),
        };
    }
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init: RequestInit = {}) => {
      if (init.signal?.aborted) throw cancelled();
      const call = `${init.method} ${String(input).replace(/^\/api/, "")}`;
      const headers = init.headers as Record<string, string> | undefined;
      const token = headers?.Authorization?.slice(7) ?? null;
      browser.sent.push({ call, as: whose(token), cookie: browser.cookie });
      const body = init.body ? JSON.parse(init.body as string) : {};
      const answer = serve(call, token, body);
      const i = holds.findIndex((h) => h.call === call);
      if (i >= 0) {
        const [hold] = holds.splice(i, 1);
        hold.there();
        await new Promise<void>((arrive, drop) => {
          void hold.gate.then(arrive);
          init.signal?.addEventListener("abort", () => drop(cancelled()));
        });
      }
      if (answer.setCookie !== undefined) browser.cookie = answer.setCookie;
      return answer.response;
    }),
  );
  return browser;
};

const loadTab = async (storage: TabStorage) => {
  vi.stubGlobal("sessionStorage", storage);
  vi.resetModules();
  const { useAuthStore } = await import("@/store/authStore");
  const client = await import("@/api/http");
  const state = () => useAuthStore.getState();
  return {
    storage,
    who: () => state().userId,
    token: () => whose(client.getAccessToken()),
    signIn: (who: string, password = "pw") => state().signIn(who, password),
    signOut: () => state().logout(),
    /** Whose name a request went in, or why it didn't. */
    ask: () =>
      client.http.post<{ served: string }>("/x").then(
        (r) => r.served,
        (e: { code: string }) => e.code,
      ),
  };
};
export type Tab = Awaited<ReturnType<typeof loadTab>>;

export const settled = async () => {
  for (let i = 0; i < 8; i++) await new Promise<void>((r) => setTimeout(r));
};
