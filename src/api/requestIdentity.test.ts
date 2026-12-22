import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageKey } from "@/store/persist";

/**
 * A request is its sender's, whatever happens to the session while it's out:
 * it goes in their name or not at all.
 *
 * One browser is played here, against a server that works as the real one
 * does. Requests are known by their access token alone; `/auth/refresh` and
 * sign-out only by the refresh cookie, which every tab shares, and which
 * changes when an answer arrives, not when it's asked for. Each tab is its
 * own copy of the app's modules; only `fetch` is played.
 */

interface Sent {
  call: string;
  /** Whose access token it carried. */
  as: string | null;
  /** Whose refresh cookie the browser held. */
  cookie: string | null;
  body: unknown;
  key?: string;
}
let sent: Sent[];
let cookie: string | null;
/** Refresh tokens: whose, and whether still good. */
let refreshTokens: Map<
  string,
  { who: string; state: "good" | "used" | "revoked" }
>;
let expired: Set<string>;
let issued: number;
let holds: { call: string; there: () => void; gate: Promise<void> }[];
/** Answers in place of the server's own, by call. */
let answers: Record<string, () => Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const refuse = (code: string) => json({ error: { code, message: code } }, 401);
const whose = (token: string | null) => token?.split(":")[1] ?? null;
const person = (who: string) => ({
  user_id: who,
  username: who,
  name: who,
  surname: "",
  role: "chief",
});

/** The refresh cookie an answer sets, once it arrives. */
type Answer = { response: Response; setCookie?: string | null };
const openSession = (who: string): Answer => {
  const n = ++issued;
  refreshTokens.set(`refresh:${who}:${n}`, { who, state: "good" });
  return {
    response: json({
      object: "session",
      access_token: `access:${who}:${n}`,
      expires_at: "2026-12-21T10:00:00Z",
      user: person(who),
    }),
    setCookie: `refresh:${who}:${n}`,
  };
};
const serve = (call: string, token: string | null, body: unknown): Answer => {
  const held = cookie === null ? undefined : refreshTokens.get(cookie);
  if (call === "POST /auth/sessions")
    return openSession((body as { username: string }).username);
  if (call === "POST /users")
    return openSession((body as { username: string }).username);
  if (call === "DELETE /auth/sessions/current") {
    if (held) held.state = "revoked";
    return { response: json({ deleted: true }), setCookie: null };
  }
  if (call === "POST /auth/refresh") {
    if (answers[call]) return { response: answers[call]() };
    if (!held || held.state === "revoked")
      return { response: refuse("refresh_token_invalid") };
    if (held.state === "used")
      return { response: refuse("refresh_token_superseded") };
    held.state = "used";
    return openSession(held.who);
  }
  if (!token) return { response: refuse("not_signed_in") };
  if (expired.has(token)) return { response: refuse("token_expired") };
  return { response: answers[call]?.() ?? json({ served: whose(token) }) };
};

const browser = async (input: string, init: RequestInit = {}) => {
  const path = String(input)
    .replace(/^\/api/, "")
    .split("?")[0];
  const call = `${init.method ?? "GET"} ${path}`;
  // Called off before it was sent: it isn't.
  if (init.signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const headers = init.headers as Record<string, string> | undefined;
  const token = headers?.Authorization?.replace("Bearer ", "") ?? null;
  const body =
    typeof init.body === "string"
      ? JSON.parse(init.body)
      : init.body instanceof FormData
        ? Object.fromEntries(init.body.entries())
        : undefined;
  sent.push({
    call,
    as: whose(token),
    cookie: whose(cookie),
    body,
    key: headers?.["Idempotency-Key"],
  });
  const answer = serve(call, token, body);
  const i = holds.findIndex((h) => h.call === call);
  if (i >= 0) {
    const [hold] = holds.splice(i, 1);
    hold.there();
    // Given up on, its answer never arrives, nor the cookie it would set.
    await new Promise<void>((arrive, giveUp) => {
      void hold.gate.then(arrive);
      init.signal?.addEventListener("abort", () =>
        giveUp(new DOMException("Aborted", "AbortError")),
      );
    });
  }
  if (answer.setCookie !== undefined) cookie = answer.setCookie;
  return answer.response;
};
/** The next such request is served, and its answer kept on the way. */
const hold = (call: string) => {
  let there!: () => void;
  let letGo!: () => void;
  const arrived = new Promise<void>((r) => (there = r));
  const gate = new Promise<void>((r) => (letGo = r));
  holds.push({ call, there, gate });
  return { arrived, letGo };
};
const expire = (who: string) => {
  for (let n = 1; n <= issued; n++) expired.add(`access:${who}:${n}`);
};
const settled = async () => {
  for (let i = 0; i < 8; i++) await new Promise<void>((r) => setTimeout(r));
};

/** A tab: loaded now, from what this browser remembers. */
const openTab = async () => {
  vi.resetModules();
  const { useAuthStore } = await import("@/store/authStore");
  const client = await import("@/api/http");
  const { authApi } = await import("@/api/authApi");
  const { streamAiAction } = await import("@/api/aiStream");
  const auth = () => useAuthStore.getState();
  return {
    ...client,
    authApi,
    auth,
    store: useAuthStore,
    who: () => auth().userId,
    /** Something `by` asks for, in words that say it was them. */
    approve: (by: string) =>
      outcome(client.http.post(APPROVE, { note: `by ${by}` })),
    ask: (by: string, opts = {}) =>
      outcome(streamAiAction(CHAT, { note: `by ${by}` }, opts)),
  };
};
type Tab = Awaited<ReturnType<typeof openTab>>;
const APPROVE = "/dmps/dmp-1/versions/2/approve";
const CHAT = "/dmps/dmp-1/ai/chat";
const outcome = (
  p: Promise<unknown>,
): Promise<{ value?: unknown; code?: string }> =>
  p.then(
    (value) => ({ value }),
    (e: { code?: string }) => ({ code: e.code }),
  );
const signedIn = async (who: string) => {
  const tab = await openTab();
  expect(await tab.auth().signIn(who, "pw")).toEqual({ ok: true });
  sent = [];
  return tab;
};
/** The sender out, u2 in, on one tab, as the menu and the form do it. */
const signOutAndIn = (tab: Tab, who: string) => {
  tab.auth().logout();
  return tab.auth().signIn(who, "pw");
};

const sentTo = (path: string) => sent.filter((s) => s.call.endsWith(path));
const refreshes = () => sentTo("/auth/refresh").length;
/** B's next request, now and after B's own token runs out, is B's. */
const staysWith = async (tab: Tab, who: string) => {
  expect(tab.who()).toBe(who);
  expect((await tab.approve(who)).value).toEqual({ served: who });
  expire(who);
  expect((await tab.approve(who)).value).toEqual({ served: who });
  expect(tab.who()).toBe(who);
  expect(whose(cookie)).toBe(who);
};

beforeEach(() => {
  localStorage.clear();
  sent = [];
  cookie = null;
  refreshTokens = new Map();
  expired = new Set();
  issued = 0;
  holds = [];
  answers = {
    [`POST ${CHAT}`]: () =>
      new Response('data: {"event":"done","entry_id":"e1"}\n\n'),
  };
  vi.stubGlobal("fetch", vi.fn(browser));
});
afterEach(() => {
  // Whatever the case: nobody's words went out in someone else's name.
  const misnamed = sent.filter((s) => {
    const note = (s.body as { note?: string } | undefined)?.note;
    return note && s.as !== null && note !== `by ${s.as}`;
  });
  vi.unstubAllGlobals();
  expect(misnamed).toEqual([]);
});

const senders = [
  ["a request", "approve", APPROVE],
  ["an AI run", "ask", CHAT],
] as const;

for (const [what, send, path] of senders) {
  describe(`${what}, its token run out`, () => {
    it("control: refreshed once and sent once more, the same, as the same person", async () => {
      const tab = await signedIn("A");
      expire("A");
      expect((await tab[send]("A")).value).toBeTruthy();
      expect(sentTo(path)).toHaveLength(2);
      expect(refreshes()).toBe(1);
      const [first, second] = sentTo(path);
      expect(second).toEqual(first);
      expect(first.as).toBe("A");
      await staysWith(tab, "A");
    });

    it("control: refused again, it isn't sent a third time", async () => {
      const tab = await signedIn("A");
      answers[`POST ${path}`] = () => refuse("token_expired");
      expect((await tab[send]("A")).code).toBe("token_expired");
      expect(sentTo(path)).toHaveLength(2);
      expect(refreshes()).toBe(1);
    });

    it("B in before the refusal arrives: not sent again, nothing refreshed for it", async () => {
      const tab = await signedIn("A");
      expire("A");
      const refused = hold(`POST ${path}`);
      const asked = tab[send]("A");
      await refused.arrived;
      await signOutAndIn(tab, "B");
      refused.letGo();
      expect((await asked).code).toBe("not_signed_in");
      expect(sentTo(path).map((s) => s.as)).toEqual(["A"]);
      expect(refreshes()).toBe(0);
      await staysWith(tab, "B");
    });

    it("B in while A's refresh is out: its answer isn't used, nor the request sent again", async () => {
      const tab = await signedIn("A");
      expire("A");
      const refreshed = hold("POST /auth/refresh");
      const asked = tab[send]("A");
      await refreshed.arrived;
      const entering = signOutAndIn(tab, "B");
      await settled();
      refreshed.letGo();
      expect(await entering).toEqual({ ok: true });
      expect((await asked).code).toBe("not_signed_in");
      await settled();
      expect(sentTo(path).map((s) => s.as)).toEqual(["A"]);
      expect(refreshes()).toBe(1);
      expect(whose(tab.getAccessToken())).toBe("B");
      await staysWith(tab, "B");
    });

    it("B in once A's refresh is done, before the request goes again: it doesn't", async () => {
      const tab = await signedIn("A");
      expire("A");
      const refused = hold(`POST ${path}`);
      const asked = tab[send]("A");
      await refused.arrived;
      const refreshed = hold("POST /auth/refresh");
      // First in line for the same refresh, ahead of the request itself.
      const first = tab.refreshSession().then(() => {
        const { response, setCookie } = openSession("B");
        cookie = setCookie!;
        return response.json().then(() => undefined);
      });
      const entered = tab.refreshSession().then(() => {
        tab.setAccessToken(`access:B:${issued}`, "B");
        tab.store.setState({ userId: "B", user: person("B") } as never);
      });
      refused.letGo();
      await settled();
      refreshed.letGo();
      await Promise.all([first, entered]);
      expect((await asked).code).toBe("not_signed_in");
      expect(sentTo(path).map((s) => s.as)).toEqual(["A"]);
      expect(refreshes()).toBe(1);
      await staysWith(tab, "B");
    });

    it("A's refresh refused once B is in: B stays signed in", async () => {
      const tab = await signedIn("A");
      expire("A");
      answers["POST /auth/refresh"] = () => refuse("refresh_token_invalid");
      const refreshed = hold("POST /auth/refresh");
      const asked = tab[send]("A");
      await refreshed.arrived;
      const entering = signOutAndIn(tab, "B");
      await settled();
      refreshed.letGo();
      await entering;
      await asked;
      delete answers["POST /auth/refresh"];
      await staysWith(tab, "B");
    });

    it("B in on another tab: not sent as B, and this tab isn't quietly B's", async () => {
      const one = await signedIn("A");
      const two = await signedIn("B");
      expire("A");
      expect((await one[send]("A")).code).toBe("not_signed_in");
      expect(sentTo(path).map((s) => s.as)).toEqual(["A"]);
      expect(sentTo("/auth/refresh").map((s) => s.cookie)).toEqual(["B"]);
      expect(one.who()).toBeNull();
      expect(one.getAccessToken()).toBeNull();
      // Nor does the next thing A's screen asks for go as B.
      expect((await one[send]("A")).code).toBe("not_signed_in");
      expect(sentTo(path)).toHaveLength(1);
      // The browser is B's: a reload, of either tab, starts as B.
      expect((await openTab()).who()).toBe("B");
      await staysWith(two, "B");
    });

    it("asked for after signing out, B being in on another tab: not sent", async () => {
      const one = await signedIn("A");
      one.auth().logout();
      await settled();
      const two = await signedIn("B");
      expect((await one[send]("A")).code).toBe("not_signed_in");
      expect(sent).toEqual([]);
      expect(one.who()).toBeNull();
      await staysWith(two, "B");
    });

    it("a page just loaded for A, the browser being B's by now: starts as B, but A's request isn't sent", async () => {
      await signedIn("A");
      const two = await signedIn("B");
      localStorage.setItem(
        storageKey("auth"),
        JSON.stringify({
          state: { userId: "A", user: person("A") },
          version: 4,
        }),
      );
      // A new tab: the tabs here share one sessionStorage, B's by now.
      sessionStorage.clear();
      // Asked for while the new tab still checks who it is: the answer, B's
      // session, comes only after.
      const checked = hold("POST /auth/refresh");
      const one = await openTab();
      await checked.arrived;
      expect(one.who()).toBe("A");
      const asked = one[send]("A");
      checked.letGo();
      expect((await asked).code).toBe("not_signed_in");
      expect(sentTo(path)).toEqual([]);
      await staysWith(one, "B");
      await staysWith(two, "B");
    });

    it("control: a page just loaded for A, the browser still A's: sent as A", async () => {
      await signedIn("A");
      const one = await openTab();
      expect((await one[send]("A")).value).toBeTruthy();
      expect(sentTo(path).map((s) => s.as)).toEqual(["A"]);
      expect(refreshes()).toBe(1);
      await staysWith(one, "A");
    });

    for (const from of ["sign-in", "a refresh"])
      it(`the token held, from ${from}, isn't the person's on screen: not sent`, async () => {
        const tab = await signedIn("A");
        if (from === "a refresh") await tab.refreshSession();
        sent = [];
        // As between a sign-in's answer and its person being shown.
        tab.store.setState({ userId: "B", user: person("B") } as never);
        expect((await tab[send]("B")).code).toBe("not_signed_in");
        expect(sent).toEqual([]);
      });
  });
}

it("a file A uploads, B in on another tab: not sent as B", async () => {
  const one = await signedIn("A");
  await signedIn("B");
  expire("A");
  const form = new FormData();
  form.append("note", "by A");
  const asked = await outcome(one.http.post("/files", form));
  expect(asked.code).toBe("not_signed_in");
  expect(sentTo("/files").map((s) => s.as)).toEqual(["A"]);
});

it("an AI run cut off half way, B in by then: not started again", async () => {
  const tab = await signedIn("A");
  let cut!: () => void;
  answers[`POST ${CHAT}`] = () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(
            new TextEncoder().encode('data: {"event":"delta","text":"Hi"}\n\n'),
          );
          cut = () => c.close();
        },
      }),
    );
  const heard = vi.fn();
  const asked = tab.ask("A", { onDelta: heard });
  await vi.waitFor(() => expect(heard).toHaveBeenCalled());
  await signOutAndIn(tab, "B");
  cut();
  expect((await asked).code).toBe("network");
  expect(sentTo(CHAT).map((s) => s.as)).toEqual(["A"]);
  expect(refreshes()).toBe(0);
  await staysWith(tab, "B");
});

describe("a refresh is one person's", () => {
  it("B's request, needing one while A's is out, gets its own", async () => {
    const tab = await signedIn("A");
    expire("A");
    answers["POST /auth/refresh"] = () => refuse("refresh_token_invalid");
    const refreshed = hold("POST /auth/refresh");
    const askedA = tab.approve("A");
    await refreshed.arrived;
    delete answers["POST /auth/refresh"];
    // B in without the form, which would have waited for A's refresh.
    cookie = openSession("B").setCookie!;
    tab.setAccessToken(`access:B:${issued}`, "B");
    tab.store.setState({ userId: "B", user: person("B") } as never);
    expire("B");
    const refreshedB = hold("POST /auth/refresh");
    const askedB = tab.approve("B");
    await settled();
    refreshed.letGo();
    await askedA;
    // Still B's one refresh, for everything of B's that needs it.
    await refreshedB.arrived;
    const askedToo = tab.approve("B");
    await settled();
    refreshedB.letGo();
    expect((await askedToo).value).toEqual({ served: "B" });
    expect((await askedB).value).toEqual({ served: "B" });
    expect(refreshes()).toBe(2);
    expect(tab.who()).toBe("B");
  });

  it("A out while it's on the way: its answer doesn't sign A back in", async () => {
    const tab = await signedIn("A");
    expire("A");
    const refreshed = hold("POST /auth/refresh");
    const asked = tab.approve("A");
    await refreshed.arrived;
    tab.auth().logout();
    const seen: unknown[] = [];
    tab.store.subscribe((s) => seen.push(s.userId));
    refreshed.letGo();
    expect((await asked).code).toBe("not_signed_in");
    await settled();
    expect(seen).toEqual([]);
    expect(tab.getAccessToken()).toBeNull();
    expect(cookie).toBeNull();
  });

  it("A out while it waits its turn: never asked for", async () => {
    const tab = await signedIn("A");
    expire("A");
    let free!: () => void;
    let last: Promise<unknown> = new Promise<void>((r) => (free = r));
    const request = (_name: string, run: () => Promise<unknown>) =>
      (last = last.then(run, run));
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    const asked = tab.approve("A");
    await settled();
    tab.auth().logout();
    free();
    expect((await asked).code).toBe("not_signed_in");
    await settled();
    expect(refreshes()).toBe(0);
    expect(cookie).toBeNull();
  });

  for (const page of ["in use", "just loaded"])
    it(`A's can't be renewed, on a page ${page}: signed out, and B in on another tab doesn't change that`, async () => {
      let one = await signedIn("A");
      expire("A");
      refreshTokens.get(cookie!)!.state = "revoked";
      if (page === "just loaded") one = await openTab();
      expect((await one.approve("A")).code).toBeTruthy();
      expect(one.who()).toBeNull();
      expect(one.getAccessToken()).toBeNull();
      const two = await signedIn("B");
      expect((await one.approve("A")).code).toBe("not_signed_in");
      expect(sent).toEqual([]);
      expect(one.who()).toBeNull();
      await staysWith(two, "B");
    });

  it("waiting to ask again after another tab's, B in meanwhile: not asked for A", async () => {
    const tab = await signedIn("A");
    expire("A");
    refreshTokens.get(cookie!)!.state = "used";
    const refused = hold("POST /auth/refresh");
    const asked = tab.approve("A");
    await refused.arrived;
    vi.useFakeTimers();
    refused.letGo();
    await vi.advanceTimersByTimeAsync(tab.SUPERSEDED_RETRY_MS / 2);
    const entering = signOutAndIn(tab, "B");
    await vi.advanceTimersByTimeAsync(tab.SUPERSEDED_RETRY_MS);
    vi.useRealTimers();
    await entering;
    expect((await asked).code).toBe("not_signed_in");
    expect(refreshes()).toBe(1);
    await staysWith(tab, "B");
  });
});

describe("signing out", () => {
  it("control: the session is revoked and its cookie gone", async () => {
    const tab = await signedIn("A");
    const theirs = refreshTokens.get(cookie!)!;
    tab.auth().logout();
    await settled();
    expect(theirs.state).toBe("revoked");
    expect(cookie).toBeNull();
    expect(tab.who()).toBeNull();
  });

  it("nothing more goes as A from then on, though the server hasn't answered", async () => {
    const tab = await signedIn("A");
    const out = hold("DELETE /auth/sessions/current");
    tab.auth().logout();
    expect(tab.getAccessToken()).toBeNull();
    await out.arrived;
    expect((await tab.approve("A")).code).toBe("not_signed_in");
    expect(sentTo(APPROVE)).toEqual([]);
    out.letGo();
  });

  for (const how of ["signIn", "register"] as const) {
    it(`A's still on the way when B comes in (${how}): B keeps token, cookie and place`, async () => {
      const tab = await signedIn("A");
      const out = hold("DELETE /auth/sessions/current");
      tab.auth().logout();
      await out.arrived;
      const entering =
        how === "signIn"
          ? tab.auth().signIn("B", "pw")
          : tab.auth().register({ username: "B" } as never);
      await settled();
      out.letGo();
      expect(await entering).toEqual({ ok: true });
      await settled();
      expect(whose(tab.getAccessToken())).toBe("B");
      expect(refreshTokens.get(cookie!)?.state).toBe("good");
      await staysWith(tab, "B");
    });
  }

  it("A's failing doesn't keep B out", async () => {
    const tab = await signedIn("A");
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await signOutAndIn(tab, "B")).toEqual({ ok: true });
    await staysWith(tab, "B");
  });
});

describe("the server never answering A", () => {
  /** B at the form, given longer than anyone should have to wait. */
  const enter = async (tab: Tab, first: () => void) => {
    vi.useFakeTimers();
    first();
    const entering = tab.auth().signIn("B", "pw");
    let result: unknown = "still waiting";
    void entering.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(30_000);
    vi.useRealTimers();
    return result;
  };

  for (const call of ["POST /auth/refresh", "DELETE /auth/sessions/current"])
    it(`${call}: B still gets in, and stays in if the answer comes after all`, async () => {
      const tab = await signedIn("A");
      expire("A");
      const stuck = hold(call);
      if (call.startsWith("POST")) {
        void tab.approve("A");
        await stuck.arrived;
      }
      expect(await enter(tab, () => tab.auth().logout())).toEqual({ ok: true });
      stuck.letGo();
      await settled();
      expect(sentTo("/auth/sessions")).toHaveLength(1);
      await staysWith(tab, "B");
    });

  it("another tab keeping its turn: B still gets in", async () => {
    const tab = await signedIn("A");
    const request = () => new Promise(() => {});
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    expect(await enter(tab, () => tab.auth().logout())).toEqual({ ok: true });
    expect(tab.who()).toBe("B");
    expect(whose(tab.getAccessToken())).toBe("B");
    expect(whose(cookie)).toBe("B");
  });

  it("control: only slow, B's sign-in waits for it and is sent once", async () => {
    const tab = await signedIn("A");
    const slow = hold("DELETE /auth/sessions/current");
    vi.useFakeTimers();
    tab.auth().logout();
    const entering = tab.auth().signIn("B", "pw");
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sentTo("/auth/sessions")).toHaveLength(0);
    slow.letGo();
    await vi.advanceTimersByTimeAsync(30_000);
    vi.useRealTimers();
    expect(await entering).toEqual({ ok: true });
    expect(sentTo("/auth/sessions")).toHaveLength(1);
    await staysWith(tab, "B");
  });

  it("control: A's refresh failing outright, A is out and B gets in", async () => {
    const tab = await signedIn("A");
    expire("A");
    answers["POST /auth/refresh"] = () => {
      throw new TypeError("Failed to fetch");
    };
    await tab.approve("A");
    expect(tab.who()).toBeNull();
    delete answers["POST /auth/refresh"];
    expect(await tab.auth().signIn("B", "pw")).toEqual({ ok: true });
    await staysWith(tab, "B");
  });
});

describe("A signed out for want of a refresh, and what the browser remembers", () => {
  const KEY = storageKey("auth");
  const kept = () => localStorage.getItem(KEY);
  const keptFor = () => JSON.parse(kept()!).state.userId;
  /** Every write to it from now on, by any tab. */
  const watchWrites = () => {
    const spy = vi.spyOn(Storage.prototype, "setItem");
    return () => spy.mock.calls.filter(([key]) => key === KEY);
  };
  afterEach(() => vi.restoreAllMocks());
  /** A's request, its refresh kept on the way and then lost. */
  const losing = async (one: Tab) => {
    expire("A");
    const refused = hold(`POST ${APPROVE}`);
    const asked = one.approve("A");
    await refused.arrived;
    let lose!: () => void;
    const lost = new Promise<never>((_, reject) => {
      lose = () => reject(new TypeError("Failed to fetch"));
    });
    vi.mocked(fetch).mockImplementationOnce(() => lost);
    refused.letGo();
    await settled();
    return async () => {
      lose();
      expect((await asked).code).toBe("token_expired");
      expect(one.who()).toBeNull();
      expect(one.auth().user).toBeNull();
      expect(one.getAccessToken()).toBeNull();
    };
  };

  for (const page of ["in use", "just loaded"])
    it(`still A's, on a page ${page}: forgotten`, async () => {
      let one = await signedIn("A");
      if (page === "just loaded") one = await openTab();
      expect(keptFor()).toBe("A");
      vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
      if (page === "in use") one.setAccessToken(null);
      expect((await one.approve("A")).code).toBe("not_signed_in");
      expect(one.who()).toBeNull();
      expect(JSON.parse(kept()!).state).toEqual({ userId: null, user: null });
      expect((await openTab()).who()).toBeNull();
    });

  it("B's by the time A's refresh is lost: untouched, and B's tab reloads as B", async () => {
    const one = await signedIn("A");
    const lose = await losing(one);
    const two = await signedIn("B");
    const theirs = kept();
    expect(keptFor()).toBe("B");
    const written = watchWrites();
    await lose();
    // Not even cleared and put back: no moment without B in it.
    expect(written()).toEqual([]);
    expect(kept()).toBe(theirs);
    expect(two.who()).toBe("B");
    expect(two.auth().user?.user_id).toBe("B");
    expect(whose(cookie)).toBe("B");
    const reloaded = await openTab();
    expect(reloaded.who()).toBe("B");
    await staysWith(reloaded, "B");
  });

  const unowned = {
    "nothing kept": null,
    "nobody's": JSON.stringify({
      state: { userId: null, user: null },
      version: 4,
    }),
    "no word of whose": JSON.stringify({ state: {}, version: 4 }),
    "no state in it": JSON.stringify({ version: 4 }),
    unreadable: '{"state":{"userId":"B"',
  };
  for (const [what, value] of Object.entries(unowned))
    it(`${what}: A is out, and it's left as it is`, async () => {
      const one = await signedIn("A");
      const lose = await losing(one);
      if (value === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, value);
      await lose();
      expect(kept()).toBe(value);
    });

  it("where the browser allows no storage, A is still signed out", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", undefined);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    });
    const one = await openTab();
    await one.auth().signIn("A", "pw");
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    one.setAccessToken(null);
    expect((await one.approve("A")).code).toBe("not_signed_in");
    expect(one.who()).toBeNull();
  });

  it("left B's, the page still remembers whoever signs in on it next", async () => {
    const one = await signedIn("A");
    const lose = await losing(one);
    await signedIn("B");
    await lose();
    expect(await one.auth().signIn("C", "pw")).toEqual({ ok: true });
    expect(keptFor()).toBe("C");
    await staysWith(await openTab(), "C");
  });
});

describe("two tabs, A's refresh out as B signs in on the other", () => {
  const race = async () => {
    const one = await signedIn("A");
    const two = await openTab();
    two.store.setState({ userId: null, user: null });
    expire("A");
    const refreshed = hold("POST /auth/refresh");
    const asked = one.approve("A");
    await refreshed.arrived;
    const entering = two.auth().signIn("B", "pw");
    await settled();
    refreshed.letGo();
    await entering;
    await settled();
    // Still A's own request, and A's own token.
    expect((await asked).value).toEqual({ served: "A" });
    return { one, two };
  };

  it("tabs taking turns: the cookie ends up B's", async () => {
    let last: Promise<unknown> = Promise.resolve();
    const request = (_name: string, run: () => Promise<unknown>) =>
      (last = last.then(run, run));
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    const { one, two } = await race();
    expect(one.who()).toBe("A");
    await staysWith(two, "B");
  });

  it("without turns the cookie may end up A's: B is asked to sign in again, never made A", async () => {
    const { two } = await race();
    expect(whose(cookie)).toBe("A");
    expect((await two.approve("B")).value).toEqual({ served: "B" });
    expire("B");
    expect((await two.approve("B")).code).toBe("not_signed_in");
    expect(two.who()).toBeNull();
    expect(sentTo(APPROVE).filter((s) => s.as === "A")).toHaveLength(2);
  });
});
