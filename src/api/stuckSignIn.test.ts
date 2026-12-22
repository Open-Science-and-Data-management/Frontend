import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGN_IN_TIMEOUT_MS, TURN_PATIENCE_MS } from "@/api/http";
import { storageKey } from "@/store/persist";
import { playBrowser, whose } from "@/test/playedBrowser";

/**
 * A sign-in or sign-up the server never answers in time is given up on: a
 * network failure on the form, the page still nobody's, and the cookie lock
 * let go before a sign-in elsewhere would stop waiting for it, so a late
 * answer can't replace the cookie of whoever signed in next. Nothing is sent
 * again, and nothing is sent to end a session the server may have opened.
 */

const IN = "POST /auth/sessions";
const TAB_USER = "dmp-researcher/tab-user";
const NETWORK = { ok: false, error: { key: "error.network" } };
type Form = "signIn" | "register";
const forms: Form[] = ["signIn", "register"];

let browser: ReturnType<typeof playBrowser>;
beforeEach(() => {
  localStorage.clear();
  browser = playBrowser();
  // A sign-up opens a session as a sign-in does: the played server answers
  // it as one.
  const played = globalThis.fetch;
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) =>
    init?.method === "POST" && String(input).endsWith("/users")
      ? played(String(input).replace(/\/users$/, "/auth/sessions"), init)
      : played(input, init),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const signIns = () => browser.sentTo("/auth/sessions");
/** A tab nobody is signed in on, and its forms. */
const openForms = async () => {
  const tab = await browser.openTab();
  const { useAuthStore } = await import("@/store/authStore");
  const enter = (form: Form, who: string) =>
    form === "signIn"
      ? tab.signIn(who)
      : useAuthStore.getState().register({ username: who } as never);
  return { tab, enter };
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
/** Nobody is in on the tab, and nothing says anybody is. */
const nobodyIn = (tab: Awaited<ReturnType<typeof openForms>>["tab"]) => {
  expect(tab.who()).toBeNull();
  expect(tab.token()).toBeNull();
  expect(tab.storage.kept.get(TAB_USER) ?? null).toBeNull();
  expect(browser.remembered()).toBeNull();
};

/**
 * The next sign-in's answer comes as far as its headers (the cookie is set),
 * and its body never does.
 */
const bodyStuck = () => {
  const played = globalThis.fetch;
  let once = true;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const answer = await played(input, init);
    if (!once || init?.method !== "POST" || String(input).endsWith("/x"))
      return answer;
    once = false;
    const never = new ReadableStream({ start: () => {} });
    return new Response(never, { status: 200 });
  });
};

it("gives up sooner than a sign-in elsewhere waits for its turn", () => {
  expect(SIGN_IN_TIMEOUT_MS).toBe(4000);
  expect(SIGN_IN_TIMEOUT_MS).toBeLessThan(TURN_PATIENCE_MS);
});

for (const form of forms)
  describe(`A's ${form} served, its answer never coming`, () => {
    const stuck = async () => {
      browser.withLocks();
      const a = await openForms();
      const late = browser.hold(IN);
      vi.useFakeTimers();
      const entering = watch(a.enter(form, "A"));
      await late.arrived;
      return { a: a.tab, late, entering };
    };

    it("a network failure at the limit, and nobody in", async () => {
      const { a, entering } = await stuck();
      await wait(SIGN_IN_TIMEOUT_MS - 1);
      expect(entering.now).toBe("still waiting");
      await wait(1);
      expect(entering.now).toEqual(NETWORK);
      nobodyIn(a);
    });

    it("sent once, never again and nothing sent to end it; its late answer signs nobody in", async () => {
      const { a, late } = await stuck();
      const writes = rememberedWrites();
      await wait(TURN_PATIENCE_MS * 10);
      late.letGo();
      await wait(TURN_PATIENCE_MS * 10);
      expect(signIns()).toHaveLength(1);
      expect(browser.sentTo("/auth/sessions/current")).toEqual([]);
      nobodyIn(a);
      expect(writes()).toEqual([]);
    });

    it("B signing in on another tab meanwhile: in by the limit, and stays in after A's late answer", async () => {
      const { a, late } = await stuck();
      await wait(1000);
      const b = await openForms();
      const entering = watch(b.enter("signIn", "B"));
      await wait(SIGN_IN_TIMEOUT_MS - 1000 - 1);
      expect(entering.now).toBe("still waiting");
      await wait(1);
      expect(entering.now).toEqual({ ok: true });
      await wait(TURN_PATIENCE_MS * 2);
      late.letGo();
      await wait(10);
      expect(whose(browser.cookie)).toBe("B");
      expect(browser.alive(browser.cookie)).toBe(true);
      browser.expire("B");
      const asked = watch(b.tab.ask());
      await wait(10);
      expect(asked.now).toBe("B");
      expect(b.tab.who()).toBe("B");
      expect(a.who()).toBeNull();
    });

    it("another tab's refresh goes then too", async () => {
      await stuck();
      const other = await browser.openTab();
      const { refreshSession } = await import("@/api/http");
      const refreshed = watch(refreshSession());
      await wait(SIGN_IN_TIMEOUT_MS - 1);
      expect(refreshed.now).toBe("still waiting");
      await wait(1);
      expect(refreshed.now).toBeNull();
      expect(other.who()).toBeNull();
    });
  });

describe("the headers in (the cookie set), the body stuck", () => {
  for (const form of forms)
    it(`${form}: a network failure at the limit, nobody in, and the lock let go`, async () => {
      browser.withLocks();
      const a = await openForms();
      bodyStuck();
      vi.useFakeTimers();
      const writes = rememberedWrites();
      const entering = watch(a.enter(form, "A"));
      await wait(0);
      expect(whose(browser.cookie)).toBe("A");
      await wait(1000);
      const b = await openForms();
      const second = watch(b.enter("signIn", "B"));
      await wait(SIGN_IN_TIMEOUT_MS - 1000);
      expect(entering.now).toEqual(NETWORK);
      expect(second.now).toEqual({ ok: true });
      expect(a.tab.who()).toBeNull();
      expect(a.tab.token()).toBeNull();
      expect(a.tab.storage.kept.get(TAB_USER) ?? null).toBeNull();
      expect(
        writes().map(([, value]) => JSON.parse(value).state.userId),
      ).toEqual(["B"]);
      expect(whose(browser.cookie)).toBe("B");
    });
});

describe("no timer left behind", () => {
  const signInWith = async (password = "pw") => {
    browser.withLocks();
    const a = await openForms();
    vi.useFakeTimers();
    const result = await a.tab.signIn("A", password);
    await wait(0);
    return result;
  };

  it("in", async () => {
    expect(await signInWith()).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("refused", async () => {
    expect((await signInWith("wrong")).ok).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("failed on the way", async () => {
    const played = globalThis.fetch;
    vi.stubGlobal("fetch", (input: string, init?: RequestInit) =>
      init?.method === "POST"
        ? Promise.reject(new TypeError("Failed to fetch"))
        : played(input, init),
    );
    expect(await signInWith()).toEqual(NETWORK);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("given up on at the limit", async () => {
    browser.withLocks();
    const a = await openForms();
    browser.hold(IN);
    vi.useFakeTimers();
    const entering = a.tab.signIn("A");
    await wait(SIGN_IN_TIMEOUT_MS);
    expect(await entering).toEqual(NETWORK);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancelled by a newer one on the same form", async () => {
    const locks = browser.withLocks();
    const a = await openForms();
    locks.keep();
    browser.hold(IN);
    vi.useFakeTimers();
    const first = a.tab.signIn("A");
    await wait(TURN_PATIENCE_MS);
    const second = a.tab.signIn("B");
    await wait(TURN_PATIENCE_MS);
    expect((await first).ok).toBe(false);
    expect(await second).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("control: answered in time", () => {
  for (const form of forms)
    it(`${form}, slow but within the limit: in`, async () => {
      browser.withLocks();
      const a = await openForms();
      const slow = browser.hold(IN);
      vi.useFakeTimers();
      const entering = watch(a.enter(form, "A"));
      await slow.arrived;
      await wait(SIGN_IN_TIMEOUT_MS - 1);
      slow.letGo();
      await wait(0);
      expect(entering.now).toEqual({ ok: true });
      expect(a.tab.who()).toBe("A");
      expect(whose(browser.cookie)).toBe("A");
    });
});
