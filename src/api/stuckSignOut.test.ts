import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  http,
  inTime,
  REFRESH_TIMEOUT_MS,
  SIGN_OUT_TIMEOUT_MS,
  TURN_PATIENCE_MS,
} from "@/api/http";
import { storageKey } from "@/store/persist";
import { playBrowser, whose } from "@/test/playedBrowser";

/**
 * A sign-out the server never answers in time is given up on: the cookie
 * lock is let go before a sign-in elsewhere would stop waiting for it, so an
 * answer that comes later can't clear the cookie of whoever signed in next.
 * The page signed out at once and stays so; nothing is sent again, and
 * nothing about who anyone is changes for it.
 */

const OUT = "DELETE /auth/sessions/current";
const TAB_USER = "dmp-researcher/tab-user";

let browser: ReturnType<typeof playBrowser>;
beforeEach(() => {
  localStorage.clear();
  browser = playBrowser();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const signOuts = () => browser.sentTo("/auth/sessions/current");
const signedIn = async (who: string) => {
  const tab = await browser.openTab();
  if (tab.who()) tab.signOut();
  expect(await tab.signIn(who)).toEqual({ ok: true });
  return tab;
};
/** How it has come out so far: "still waiting" until it does. */
const watch = <T>(outcome: Promise<T>) => {
  const seen = { now: "still waiting" as unknown };
  outcome.then(
    (value) => (seen.now = value),
    (error: { code?: string; name?: string }) =>
      (seen.now = `failed: ${error?.code ?? error?.name}`),
  );
  return seen;
};
/** Writes to what the browser remembers, from now on. */
const rememberedWrites = () => {
  const writes = vi.spyOn(Storage.prototype, "setItem");
  return () => writes.mock.calls.filter(([key]) => key === storageKey("auth"));
};

/**
 * The answer to the sign-out's request comes as far as its headers (the
 * cookie is cleared), and its body never does.
 */
const signOutBodyStuck = () => {
  const played = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const answer = await played(input, init);
    if (init?.method !== "DELETE") return answer;
    const never = new ReadableStream({ start: () => {} });
    return new Response(never, { status: 200 });
  });
};

it("gives up sooner than a sign-in waits for its turn, as a refresh does", () => {
  expect(SIGN_OUT_TIMEOUT_MS).toBe(4000);
  expect(SIGN_OUT_TIMEOUT_MS).toBeLessThan(TURN_PATIENCE_MS);
  expect(REFRESH_TIMEOUT_MS).toBeLessThan(TURN_PATIENCE_MS);
});

for (const locks of [true, false])
  describe(`A's sign-out served, its answer never coming (${locks ? "tabs taking turns" : "no turns"})`, () => {
    const stuck = async () => {
      if (locks) browser.withLocks();
      const a = await signedIn("A");
      const other = await browser.openTab();
      expect(other.who()).toBe("A");
      browser.expire("A");
      const late = browser.hold(OUT);
      vi.useFakeTimers();
      a.signOut();
      await late.arrived;
      return { a, other, late };
    };

    it("A's other tab waits no longer than the limit, and finds A signed out", async () => {
      const { other } = await stuck();
      const asked = watch(other.ask());
      await wait(SIGN_OUT_TIMEOUT_MS - 1);
      if (locks) expect(asked.now).toBe("still waiting");
      await wait(1);
      expect(asked.now).toBe("token_expired");
      expect(other.who()).toBeNull();
    });

    it("B signing in on another tab after the limit: B's cookie stays B's, the late answer notwithstanding", async () => {
      const { late } = await stuck();
      await wait(SIGN_OUT_TIMEOUT_MS);
      const b = await browser.openTab();
      const entering = watch(b.signIn("B"));
      await wait(0);
      expect(entering.now).toEqual({ ok: true });
      late.letGo();
      await wait(10);
      expect(whose(browser.cookie)).toBe("B");
      expect(browser.alive(browser.cookie)).toBe(true);
      browser.expire("B");
      const asked = watch(b.ask());
      await wait(10);
      expect(asked.now).toBe("B");
      expect(b.who()).toBe("B");
    });

    it("sent once, never again; nothing about who anyone is changes, nor what's remembered", async () => {
      const { a, late } = await stuck();
      const remembered = browser.remembered();
      const tabUser = a.storage.kept.get(TAB_USER) ?? null;
      const writes = rememberedWrites();
      await wait(TURN_PATIENCE_MS * 10);
      late.letGo();
      await wait(TURN_PATIENCE_MS * 10);
      expect(signOuts()).toHaveLength(1);
      expect(a.who()).toBeNull();
      expect(a.token()).toBeNull();
      expect(a.storage.kept.get(TAB_USER) ?? null).toBe(tabUser);
      expect(browser.remembered()).toBe(remembered);
      expect(writes()).toEqual([]);
      expect(browser.hasSession("A")).toBe(false);
    });
  });

describe("tabs taking turns: B's sign-in made while A's sign-out is stuck", () => {
  const meanwhile = async () => {
    browser.withLocks();
    const a = await signedIn("A");
    const late = browser.hold(OUT);
    vi.useFakeTimers();
    a.signOut();
    await late.arrived;
    await wait(1000);
    const b = await browser.openTab();
    const entering = watch(b.signIn("B"));
    return { b, late, entering };
  };

  it("goes in its turn when A's is given up on, before it would stop waiting", async () => {
    const { entering } = await meanwhile();
    await wait(SIGN_OUT_TIMEOUT_MS - 1000 - 1);
    expect(entering.now).toBe("still waiting");
    await wait(1);
    expect(entering.now).toEqual({ ok: true });
  });

  it("in, by then, before its own wait for a turn would run out", async () => {
    const { entering } = await meanwhile();
    await wait(TURN_PATIENCE_MS - 1);
    expect(entering.now).toEqual({ ok: true });
  });

  it("B keeps using its own session after A's late answer", async () => {
    const { b, late } = await meanwhile();
    // Long enough for B to be in however it got there.
    await wait(TURN_PATIENCE_MS + 1000);
    expect(whose(browser.cookie)).toBe("B");
    late.letGo();
    await wait(10);
    expect(whose(browser.cookie)).toBe("B");
    expect(browser.alive(browser.cookie)).toBe(true);
    browser.expire("B");
    const asked = watch(b.ask());
    await wait(10);
    expect(asked.now).toBe("B");
  });

  it("B signing out then: sent with B's cookie, and B's session ends", async () => {
    const { b, late } = await meanwhile();
    await wait(SIGN_OUT_TIMEOUT_MS);
    const cookie = browser.cookie;
    expect(whose(cookie)).toBe("B");
    b.signOut();
    await wait(10);
    expect(signOuts().at(-1)?.cookie).toBe(cookie);
    expect(browser.hasSession("B")).toBe(false);
    late.letGo();
    await wait(10);
    expect(browser.hasSession("B")).toBe(false);
  });
});

describe("tabs taking turns: the headers in (the cookie cleared), the body stuck", () => {
  it("the cookie is cleared then, and the lock let go at the limit", async () => {
    browser.withLocks();
    const a = await signedIn("A");
    const other = await browser.openTab();
    browser.expire("A");
    signOutBodyStuck();
    vi.useFakeTimers();
    a.signOut();
    await wait(0);
    expect(browser.cookie).toBeNull();
    const asked = watch(other.ask());
    await wait(SIGN_OUT_TIMEOUT_MS - 1);
    expect(asked.now).toBe("still waiting");
    await wait(1);
    expect(asked.now).toBe("token_expired");
  });

  it("B signing in meanwhile gets in at the limit and keeps its session", async () => {
    browser.withLocks();
    const a = await signedIn("A");
    signOutBodyStuck();
    vi.useFakeTimers();
    a.signOut();
    await wait(1000);
    const b = await browser.openTab();
    const entering = watch(b.signIn("B"));
    await wait(SIGN_OUT_TIMEOUT_MS - 1000);
    expect(entering.now).toEqual({ ok: true });
    expect(whose(browser.cookie)).toBe("B");
    browser.expire("B");
    const asked = watch(b.ask());
    await wait(10);
    expect(asked.now).toBe("B");
  });
});

describe("no timer left behind", () => {
  const signOutWith = async (answer?: () => Promise<Response>) => {
    browser.withLocks();
    const a = await signedIn("A");
    if (answer) {
      const played = globalThis.fetch;
      vi.stubGlobal("fetch", (input: string, init?: RequestInit) =>
        init?.method === "DELETE" ? answer() : played(input, init),
      );
    }
    vi.useFakeTimers();
    a.signOut();
    await wait(0);
    return a;
  };

  it("answered", async () => {
    await signOutWith();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("refused", async () => {
    await signOutWith(async () => new Response("{}", { status: 500 }));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("failed on the way", async () => {
    await signOutWith(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("given up on at the limit", async () => {
    browser.hold(OUT);
    await signOutWith();
    await wait(SIGN_OUT_TIMEOUT_MS);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancelled by a sign-in on the same tab that won't wait for it", async () => {
    const locks = browser.withLocks();
    const a = await signedIn("A");
    locks.keep();
    browser.hold(OUT);
    vi.useFakeTimers();
    a.signOut();
    const entering = a.signIn("B");
    await wait(TURN_PATIENCE_MS + 2000);
    expect(await entering).toEqual({ ok: true });
    expect(signOuts()).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

it("given up on before its turn came: nothing is sent", async () => {
  const before = signOuts().length;
  const turn = new AbortController();
  turn.abort();
  const going = inTime(turn.signal, SIGN_OUT_TIMEOUT_MS, (signal, within) =>
    within(http.delete("/auth/sessions/current", { auth: false, signal })),
  );
  await expect(going).rejects.toThrow();
  expect(signOuts().length).toBe(before);
});

it("reading an answer, once given up on, waits for nothing", async () => {
  const turn = new AbortController();
  turn.abort();
  const never = new Promise<never>(() => {});
  const reading = watch(
    inTime(turn.signal, SIGN_OUT_TIMEOUT_MS, (_signal, within) =>
      within(never),
    ),
  );
  await new Promise((resolve) => setTimeout(resolve));
  expect(reading.now).not.toBe("still waiting");
});

describe("control: answered in time", () => {
  it("at once: signed out, the cookie cleared, A's session over", async () => {
    const a = await signedIn("A");
    a.signOut();
    await vi.waitFor(() => expect(signOuts()).toHaveLength(1));
    await vi.waitFor(() => expect(browser.cookie).toBeNull());
    expect(browser.hasSession("A")).toBe(false);
  });

  it("slow, within the limit: its answer is kept and others wait for it", async () => {
    browser.withLocks();
    const a = await signedIn("A");
    const other = await browser.openTab();
    browser.expire("A");
    const slow = browser.hold(OUT);
    vi.useFakeTimers();
    a.signOut();
    await slow.arrived;
    const asked = watch(other.ask());
    await wait(2000);
    expect(asked.now).toBe("still waiting");
    slow.letGo();
    await wait(0);
    expect(browser.cookie).toBeNull();
    expect(asked.now).toBe("token_expired");
  });
});
