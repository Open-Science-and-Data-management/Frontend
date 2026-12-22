import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TURN_PATIENCE_MS } from "@/api/http";
import { playBrowser, settled, whose, type Tab } from "@/test/playedBrowser";

/**
 * A tab is the person's who signed in on it, and stays so when it reloads:
 * the refresh cookie, which any tab may have changed, can keep them signed in
 * or not, but can't make the tab someone else's.
 */

let browser: ReturnType<typeof playBrowser>;
beforeEach(() => {
  localStorage.clear();
  browser = playBrowser();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const signedIn = async (who: string) => {
  const tab = await browser.openTab();
  // A new tab may start as whoever the browser remembers.
  if (tab.who()) tab.signOut();
  expect(await tab.signIn(who)).toEqual({ ok: true });
  return tab;
};
/** Just loaded and asked for something: at sign-in, with nothing sent. */
const asksToSignIn = async (tab: Tab) => {
  const before = browser.sentTo("/x").length;
  expect(await tab.ask()).toBe("not_signed_in");
  expect(await tab.ask()).toBe("not_signed_in");
  expect(browser.sentTo("/x")).toHaveLength(before);
  expect(tab.who()).toBeNull();
  expect(tab.token()).toBeNull();
};
const goesOnAs = async (tab: Tab, who: string) => {
  expect(await tab.ask()).toBe(who);
  expect(tab.who()).toBe(who);
};

for (const locks of [true, false])
  describe(`A's refresh answered after B is in on another tab (${locks ? "tabs taking turns" : "no turns"})`, () => {
    /** The cookie has gone back to A's, and A's tab has said so. */
    const turned = async () => {
      if (locks) browser.withLocks();
      const one = await signedIn("A");
      const two = await browser.openTab();
      browser.expire("A");
      const late = browser.hold("POST /auth/refresh");
      const asked = one.ask();
      await late.arrived;
      vi.useFakeTimers();
      two.signOut();
      const entering = two.signIn("B");
      await vi.advanceTimersByTimeAsync(TURN_PATIENCE_MS * 2);
      vi.useRealTimers();
      expect(await entering).toEqual({ ok: true });
      await goesOnAs(two, "B");
      late.letGo();
      expect(await asked).toBe("A");
      await settled();
      expect(whose(browser.cookie)).toBe("A");
      return { one, two };
    };

    it("B's tab reloaded asks B to sign in, every time, and never becomes A's", async () => {
      const { one, two } = await turned();
      const remembered = browser.remembered();
      const again = await browser.reload(two);
      await asksToSignIn(again);
      await asksToSignIn(await browser.reload(again));
      // A's tab, and what it had remembered, are as they were.
      expect(browser.remembered()).toBe(remembered);
      await goesOnAs(one, "A");
      await goesOnAs(await browser.reload(one), "A");
    });

    it("a copy of B's tab does the same", async () => {
      const { two } = await turned();
      await asksToSignIn(await browser.duplicate(two));
    });

    it("B, signing in there again, is B", async () => {
      const { two } = await turned();
      const again = await browser.reload(two);
      await asksToSignIn(again);
      expect(await again.signIn("B")).toEqual({ ok: true });
      await goesOnAs(await browser.reload(again), "B");
    });
  });

describe("A, then B on another tab", () => {
  it("A's tab reloaded asks to sign in; B's, and what's remembered, stay B's", async () => {
    const one = await signedIn("A");
    const two = await signedIn("B");
    const remembered = browser.remembered();
    await asksToSignIn(await browser.reload(one));
    expect(browser.remembered()).toBe(remembered);
    await goesOnAs(two, "B");
    await goesOnAs(await browser.reload(two), "B");
  });

  it("A's tab, signed out on finding so, doesn't turn into B's when reloaded", async () => {
    const one = await signedIn("A");
    await signedIn("B");
    browser.expire("A");
    expect(await one.ask()).toBe("not_signed_in");
    await asksToSignIn(await browser.reload(one));
  });

  it("…nor does one whose session couldn't be renewed before B came", async () => {
    const one = await signedIn("A");
    browser.expire("A");
    browser.cookie = null;
    expect(await one.ask()).toBe("token_expired");
    expect(one.who()).toBeNull();
    await signedIn("B");
    await asksToSignIn(await browser.reload(one));
  });

  it("then A again: A's tabs go on as A, B's asks to sign in", async () => {
    const one = await signedIn("A");
    const two = await signedIn("B");
    const three = await signedIn("A");
    await goesOnAs(await browser.reload(one), "A");
    await goesOnAs(await browser.reload(three), "A");
    await asksToSignIn(await browser.reload(two));
  });
});

describe("control: where the cookie still decides", () => {
  it("the same person's reload, and a copy of their tab", async () => {
    const tab = await signedIn("A");
    await goesOnAs(await browser.reload(tab), "A");
    await goesOnAs(await browser.duplicate(tab), "A");
  });

  it("a tab opened anew, as after the browser was closed", async () => {
    await signedIn("A");
    await goesOnAs(await browser.openTab(), "A");
  });

  it("a tab its person signed out of is nobody's: it follows B's sign-in", async () => {
    const one = await signedIn("A");
    one.signOut();
    await settled();
    await signedIn("B");
    await goesOnAs(await browser.reload(one), "B");
  });

  it("a tab opened anew stays whoever's it turned out to be", async () => {
    await signedIn("A");
    const one = await browser.openTab();
    await goesOnAs(one, "A");
    await signedIn("B");
    await asksToSignIn(await browser.reload(one));
  });
});

it("keeps who it is, and nothing else about them", async () => {
  const tab = await signedIn("A");
  expect([...tab.storage.kept.values()]).toEqual(["A"]);
  tab.signOut();
  expect([...tab.storage.kept.values()]).toEqual([]);
});

describe("a browser that won't store it", () => {
  const denied = () => {
    throw new DOMException("Denied", "SecurityError");
  };
  it("refusing each use: signing in and out still work; a reload asks to sign in again", async () => {
    const storage = {
      kept: new Map<string, string>(),
      getItem: denied,
      setItem: denied,
      removeItem: denied,
    };
    const tab = await browser.openTab(storage);
    expect(await tab.signIn("A")).toEqual({ ok: true });
    await goesOnAs(tab, "A");
    // Whose tab it was can't be told: the cookie isn't taken on trust.
    const again = await browser.reload(tab);
    await asksToSignIn(again);
    expect(await again.signIn("A")).toEqual({ ok: true });
    await goesOnAs(again, "A");
    again.signOut();
    expect(again.who()).toBeNull();
  });

  it("refusing altogether: the same", async () => {
    const plain = globalThis.sessionStorage;
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      get: denied,
    });
    try {
      vi.resetModules();
      const { useAuthStore } = await import("@/store/authStore");
      expect(await useAuthStore.getState().signIn("A", "pw")).toEqual({
        ok: true,
      });
      useAuthStore.getState().logout();
      expect(useAuthStore.getState().userId).toBeNull();
    } finally {
      Object.defineProperty(globalThis, "sessionStorage", {
        configurable: true,
        writable: true,
        value: plain,
      });
    }
  });
});
