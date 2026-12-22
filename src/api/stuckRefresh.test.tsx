import { act } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  inTurn,
  refreshSession,
  REFRESH_TIMEOUT_MS,
  soonInTurn,
  TURN_PATIENCE_MS,
} from "@/api/http";
import { storageKey } from "@/store/persist";
import { playBrowser, whose, type Tab } from "@/test/playedBrowser";

/**
 * A refresh the server never answers in time is given up on: the cookie lock
 * is let go before a sign-in elsewhere would stop waiting for it, so an
 * answer that comes later can't replace that sign-in's cookie. Given up on,
 * it's a network failure: nobody is signed out for it, and nothing about who
 * the tab is changes. A new tab still checking says it couldn't, and offers
 * to try again or to sign in.
 */

const TAB_USER = "dmp-researcher/tab-user";
const REFRESH = "POST /auth/refresh";

let browser: ReturnType<typeof playBrowser>;
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  browser = playBrowser();
  // Whole records, as the real server gives them, for the header to draw.
  const played = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const answer = await played(input, init);
    const body = await answer
      .clone()
      .json()
      .catch(() => null);
    const record = (who: string) => ({
      user_id: who,
      username: who,
      name: who,
      surname: "Probe",
      role: "researcher",
    });
    if (String(input).endsWith("/users/me") && body?.served)
      return new Response(JSON.stringify(record(body.served)));
    if (!body?.user) return answer;
    body.user = record(body.user.user_id);
    return new Response(JSON.stringify(body), { status: answer.status });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const signedIn = async (who: string) => {
  const tab = await browser.openTab();
  if (tab.who()) tab.signOut();
  expect(await tab.signIn(who)).toEqual({ ok: true });
  return tab;
};
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const refreshes = () => browser.sentTo("/auth/refresh").length;
/** Everything that says who a tab is, or whom the browser remembers. */
const identity = (tab: Tab) => ({
  who: tab.who(),
  tab: tab.storage.kept.get(TAB_USER) ?? null,
  remembered: browser.remembered(),
});

/**
 * The next refresh is answered as far as its headers: the cookie is set,
 * and its body never comes.
 */
const bodyStuck = () => {
  const played = globalThis.fetch;
  let once = true;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const answer = await played(input, init);
    if (!once || !String(input).endsWith("/auth/refresh")) return answer;
    once = false;
    const never = new ReadableStream({ start: () => {} });
    return new Response(never, { status: answer.status });
  });
};

it("gives up sooner than a sign-in waits for its turn", () => {
  expect(REFRESH_TIMEOUT_MS).toBe(4000);
  expect(REFRESH_TIMEOUT_MS).toBeLessThan(TURN_PATIENCE_MS);
});

for (const locks of [true, false])
  describe(`A's refresh never answered (${locks ? "tabs taking turns" : "no turns"})`, () => {
    const stuck = async () => {
      const lock = locks ? browser.withLocks() : null;
      const one = await signedIn("A");
      browser.expire("A");
      const late = browser.hold(REFRESH);
      vi.useFakeTimers();
      const asked = one.ask();
      await late.arrived;
      return { one, late, asked, lock };
    };

    it("a network failure at the time limit: A's page stays A's, nothing about who it is changes", async () => {
      const { one, asked } = await stuck();
      const before = identity(one);
      await wait(REFRESH_TIMEOUT_MS - 1);
      expect(await Promise.race([asked, "still waiting"])).toBe(
        "still waiting",
      );
      await wait(1);
      expect(await asked).toBe("network");
      expect(identity(one)).toEqual(before);
      expect(browser.sentTo("/auth/sessions/current")).toEqual([]);
    });

    it("its answer coming after that sets nothing: no token, no cookie", async () => {
      const { one, late, asked } = await stuck();
      const cookie = browser.cookie;
      const token = one.token();
      await wait(REFRESH_TIMEOUT_MS);
      await asked;
      late.letGo();
      await wait(1000);
      expect(browser.cookie).toBe(cookie);
      expect(one.token()).toBe(token);
      expect(one.who()).toBe("A");
    });

    it("B signs in on another tab meanwhile: B's cookie is the one left", async () => {
      const { late } = await stuck();
      const two = await browser.openTab();
      two.signOut();
      const entering = two.signIn("B");
      await wait(TURN_PATIENCE_MS * 2);
      expect(await entering).toEqual({ ok: true });
      late.letGo();
      await wait(1000);
      expect(whose(browser.cookie)).toBe("B");
      expect(browser.alive(browser.cookie)).toBe(true);
      expect(two.who()).toBe("B");
    });
  });

describe("tabs taking turns: the lock is let go at the time limit", () => {
  it("another tab's refresh goes ahead then, before a sign-in would stop waiting", async () => {
    browser.withLocks();
    const one = await signedIn("A");
    browser.expire("A");
    browser.hold(REFRESH);
    vi.useFakeTimers();
    void one.ask();
    const two = await browser.openTab();
    const asked = two.ask();
    await wait(REFRESH_TIMEOUT_MS - 1);
    expect(refreshes()).toBe(1);
    await wait(1);
    expect(refreshes()).toBe(2);
    expect(REFRESH_TIMEOUT_MS).toBeLessThan(TURN_PATIENCE_MS);
    await asked;
  });

  it("a sign-out on another tab is sent then too", async () => {
    browser.withLocks();
    const one = await signedIn("A");
    browser.expire("A");
    browser.hold(REFRESH);
    vi.useFakeTimers();
    void one.ask();
    const two = await browser.openTab();
    two.signOut();
    await wait(REFRESH_TIMEOUT_MS - 1);
    expect(browser.sentTo("/auth/sessions/current")).toEqual([]);
    await wait(1);
    expect(browser.sentTo("/auth/sessions/current")).toHaveLength(1);
  });
});

describe("the headers in, the body stuck", () => {
  it("the cookie the headers set stays, as a browser keeps it, and A goes on with it", async () => {
    const one = await signedIn("A");
    browser.expire("A");
    bodyStuck();
    vi.useFakeTimers();
    const asked = one.ask();
    await wait(REFRESH_TIMEOUT_MS);
    expect(await asked).toBe("network");
    const renewed = browser.cookie;
    expect(browser.alive(renewed)).toBe(true);
    expect(one.who()).toBe("A");
    vi.useRealTimers();
    expect(await one.ask()).toBe("A");
  });
});

describe("refused, the body of the refusal stuck", () => {
  it("a network failure at the time limit too, and the lock let go", async () => {
    browser.withLocks();
    const one = await signedIn("A");
    browser.expire("A");
    const played = globalThis.fetch;
    let once = true;
    vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
      if (!once || !String(input).endsWith("/auth/refresh"))
        return played(input, init);
      once = false;
      const never = new ReadableStream({ start: () => {} });
      return new Response(never, { status: 401 });
    });
    vi.useFakeTimers();
    const asked = one.ask();
    const two = await browser.openTab();
    const other = two.ask();
    await wait(REFRESH_TIMEOUT_MS);
    expect(await asked).toBe("network");
    expect(one.who()).toBe("A");
    expect(await other).toBe("A");
  });
});

describe("given up on while still waiting its turn", () => {
  it("a sign-in that won't wait: when its turn comes, no refresh is sent", async () => {
    const one = await signedIn("A");
    browser.expire("A");
    const token = one.token();
    vi.useFakeTimers();
    // Something ahead of it in turn that doesn't end.
    let free!: () => void;
    void inTurn(() => new Promise<void>((resolve) => (free = resolve)));
    const refreshed = refreshSession().then(
      (session) => (session ? "renewed" : null),
      (error: { code: string }) => error.code,
    );
    // A sign-in stops waiting, and every turn before it is given up on.
    const signing = soonInTurn(async () => "signed in");
    await wait(TURN_PATIENCE_MS + 10);
    expect(await signing).toBe("signed in");
    const before = refreshes();
    free();
    await wait(REFRESH_TIMEOUT_MS * 2);
    expect(refreshes()).toBe(before);
    expect(await refreshed).toBeNull();
    expect(one.token()).toBe(token);
  });
});

describe("control: answered in time", () => {
  it("renewed: as before", async () => {
    const one = await signedIn("A");
    browser.expire("A");
    vi.useFakeTimers();
    const asked = one.ask();
    await wait(0);
    expect(await asked).toBe("A");
  });

  it("refused: signed out, as before", async () => {
    const one = await signedIn("A");
    browser.expire("A");
    browser.cookie = "refresh:A:999";
    vi.useFakeTimers();
    expect(await one.ask()).toBe("token_expired");
    expect(one.who()).toBeNull();
  });
});

/** A tab opened anew while the browser remembers A, its check never answered. */
const newTabStuck = async (rememberedName?: string) => {
  const one = await signedIn("A");
  if (rememberedName) {
    // A name only the remembered record has, to see if it's ever drawn.
    const kept = JSON.parse(localStorage.getItem(storageKey("auth"))!);
    kept.state.user.name = rememberedName;
    localStorage.setItem(storageKey("auth"), JSON.stringify(kept));
  }
  const late = browser.hold(REFRESH);
  vi.useFakeTimers();
  const tab = await browser.openTab();
  const root = document.createElement("div");
  document.body.append(root);
  const shown = new Set<string>();
  new MutationObserver(() => {
    if (root.outerHTML.includes("Ann")) shown.add("A");
  }).observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  const { default: App } = await import("@/App");
  await act(async () =>
    createRoot(root).render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <App />
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
  await late.arrived;
  return { one, tab, late, root, shown };
};
const failed = (root: HTMLElement) =>
  root.querySelector('[data-session-check="failed"]');
const button = (root: HTMLElement, name: "retry" | "signIn") =>
  root.querySelector<HTMLElement>(`[data-session-check-action="${name}"]`);
const tick = (ms: number) => act(async () => void (await wait(ms)));

describe("a new tab's check not answered in time", () => {
  // The whole app is built once beforehand: on a busy machine that alone can
  // take longer than a test is given.
  beforeAll(() => import("@/App"), 60_000);

  it("says so, offers to try again or to sign in, and shows nobody", async () => {
    const { root, shown, tab } = await newTabStuck("Ann");
    const remembered = browser.remembered();
    await tick(REFRESH_TIMEOUT_MS - 1);
    expect(failed(root)).toBeNull();
    await tick(1);
    expect(failed(root)).not.toBeNull();
    expect(button(root, "retry")).not.toBeNull();
    expect(button(root, "signIn")).not.toBeNull();
    expect(shown).toEqual(new Set());
    expect(browser.remembered()).toBe(remembered);
    expect(tab.storage.kept.get(TAB_USER)).toBeUndefined();
  });

  it("B signing in on another tab meanwhile: what's remembered stays B's, through failing and trying again", async () => {
    const { root } = await newTabStuck();
    await act(async () => {
      const b = await browser.openTab();
      b.signOut();
      await b.signIn("B");
    });
    const remembered = browser.remembered();
    expect(JSON.parse(remembered!).state.userId).toBe("B");
    browser.hold(REFRESH);
    await tick(REFRESH_TIMEOUT_MS);
    expect(failed(root)).not.toBeNull();
    expect(browser.remembered()).toBe(remembered);
    await act(async () => button(root, "retry")!.click());
    expect(browser.remembered()).toBe(remembered);
  });

  it("its answer coming after that changes nothing", async () => {
    const { root, late, tab } = await newTabStuck();
    const cookie = browser.cookie;
    await tick(REFRESH_TIMEOUT_MS);
    late.letGo();
    await tick(1000);
    expect(failed(root)).not.toBeNull();
    expect(browser.cookie).toBe(cookie);
    expect(tab.token()).toBeNull();
    expect(tab.storage.kept.get(TAB_USER)).toBeUndefined();
  });

  it("trying again: whoever the server confirms then", async () => {
    const { root } = await newTabStuck();
    await tick(REFRESH_TIMEOUT_MS);
    // B is in by now: the server, not what's remembered, says who this is.
    await act(async () => {
      const b = await browser.openTab();
      b.signOut();
      await b.signIn("B");
    });
    await act(async () => button(root, "retry")!.click());
    await tick(100);
    expect(failed(root)).toBeNull();
    expect(root.querySelector("[aria-label*='B Probe']")).not.toBeNull();
  });

  it("signing in instead: the sign-in page, what's remembered and the cookie left as they were", async () => {
    const { root } = await newTabStuck();
    await tick(REFRESH_TIMEOUT_MS);
    const remembered = browser.remembered();
    const cookie = browser.cookie;
    await act(async () => button(root, "signIn")!.click());
    await tick(100);
    expect(root.querySelector("#login-password")).not.toBeNull();
    expect(browser.remembered()).toBe(remembered);
    expect(browser.cookie).toBe(cookie);
  });
});
