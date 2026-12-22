import { act } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageKey } from "@/store/persist";
import { playBrowser, settled, whose, type Tab } from "@/test/playedBrowser";

/**
 * A page opens as the person whose tab it is, or as nobody: never, not even
 * until its session is checked, as someone else the browser remembers. Where
 * the browser won't keep whose tab it is, a reload can't tell, so it opens as
 * nobody and asks to sign in, rather than take whoever the cookie is.
 */

const TAB_USER = "dmp-researcher/tab-user";

let browser: ReturnType<typeof playBrowser>;
beforeEach(() => {
  localStorage.clear();
  browser = playBrowser();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const signedIn = async (who: string) => {
  const tab = await browser.openTab();
  if (tab.who()) tab.signOut();
  expect(await tab.signIn(who)).toEqual({ ok: true });
  return tab;
};
/** Whom the page shows, read before it has sent anything. */
const shown = async () => {
  const { useAuthStore } = await import("@/store/authStore");
  const { userId, user } = useAuthStore.getState();
  return { userId, name: user?.name ?? null, role: user?.role ?? null };
};
const NOBODY = { userId: null, name: null, role: null };
const asksToSignIn = async (tab: Tab) => {
  expect(await tab.ask()).toBe("not_signed_in");
  expect(tab.who()).toBeNull();
};
/** Requests that went in `who`'s name. */
const sentAs = (who: string) => browser.sent.filter((s) => s.as === who);

describe("a tab opened while the browser remembers someone else", () => {
  it("A's tab, reloaded after B signed in on another, shows nobody from the start", async () => {
    const one = await signedIn("A");
    await signedIn("B");
    const remembered = browser.remembered();
    browser.sent = [];
    const again = await browser.reload(one);
    expect(await shown()).toEqual(NOBODY);
    expect(browser.sent).toEqual([]);
    expect(browser.remembered()).toBe(remembered);
    await asksToSignIn(again);
    await settled();
    expect(sentAs("B")).toEqual([]);
    // What's remembered is B's, as B left it.
    expect(JSON.parse(browser.remembered()!).state.userId).toBe("B");
  });

  it("B's tab, while the browser remembers A as admin, shows neither A nor A's menu", async () => {
    await signedIn("A");
    const two = await signedIn("B");
    const admin = JSON.stringify({
      state: {
        userId: "A",
        user: { user_id: "A", username: "A", name: "A", role: "admin" },
      },
      version: 4,
    });
    localStorage.setItem(storageKey("auth"), admin);
    await browser.reload(two);
    expect(await shown()).toEqual(NOBODY);
    expect(localStorage.getItem(storageKey("auth"))).toBe(admin);
  });

  it("the sign-in page opens there, rather than sending it home as B", async () => {
    const one = await signedIn("Anna");
    await signedIn("Bobby");
    // A whole record, as the server gives one, for the header to draw.
    const kept = JSON.parse(browser.remembered()!);
    kept.state.user.surname = "Brown";
    localStorage.setItem(storageKey("auth"), JSON.stringify(kept));
    await browser.reload(one);
    const { default: App } = await import("@/App");
    const root = document.createElement("div");
    document.body.append(root);
    await act(async () =>
      createRoot(root).render(
        <HelmetProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <App />
          </MemoryRouter>
        </HelmetProvider>,
      ),
    );
    expect(root.querySelector('input[type="password"]')).not.toBeNull();
    expect(root.textContent).not.toContain("Bobby");
  });

  it("an older record of A's, opened in B's tab, isn't rewritten on opening", async () => {
    const two = await signedIn("B");
    const older = JSON.stringify({
      state: { userId: "A", user: { user_id: "A", username: "A", name: "A" } },
      version: 3,
    });
    localStorage.setItem(storageKey("auth"), older);
    await browser.reload(two);
    expect(await shown()).toEqual(NOBODY);
    await settled();
    expect(localStorage.getItem(storageKey("auth"))).toBe(older);
  });

  describe("control: shown at once where it's the tab's own person, or a new tab", () => {
    it("the same person's reload, and a copy of their tab", async () => {
      const tab = await signedIn("A");
      browser.sent = [];
      await browser.reload(tab);
      expect((await shown()).userId).toBe("A");
      await browser.duplicate(tab);
      expect((await shown()).userId).toBe("A");
      expect(browser.sent).toEqual([]);
    });

    it("a tab opened anew", async () => {
      await signedIn("A");
      await browser.openTab();
      expect((await shown()).name).toBe("A");
    });
  });
});

const refuse = () => {
  throw new DOMException("Denied", "SecurityError");
};
/** Tab storage that fails as some browsers' does; `stale` is a value left from before. */
const broken = (how: "everything" | "writing", stale?: string) => {
  const kept = new Map<string, string>(stale ? [[TAB_USER, stale]] : []);
  return {
    kept,
    getItem: how === "everything" ? refuse : (k: string) => kept.get(k) ?? null,
    setItem: refuse,
    removeItem: refuse,
  };
};

for (const how of ["everything", "writing"] as const)
  describe(`a browser refusing ${how} in the tab's storage`, () => {
    it("signing in there works, and the page goes on as that person", async () => {
      const tab = await browser.openTab(broken(how));
      expect(await tab.signIn("A")).toEqual({ ok: true });
      expect(await tab.ask()).toBe("A");
      browser.expire("A");
      expect(await tab.ask()).toBe("A");
      tab.signOut();
      expect(tab.who()).toBeNull();
    });

    it("reloaded after B signed in on another tab: nobody, and never B", async () => {
      const one = await browser.openTab(broken(how));
      expect(await one.signIn("A")).toEqual({ ok: true });
      await signedIn("B");
      const cookie = browser.cookie;
      const remembered = browser.remembered();
      browser.sent = [];
      const again = await browser.reload(one);
      expect(await shown()).toEqual(NOBODY);
      await asksToSignIn(again);
      await asksToSignIn(again);
      expect(sentAs("B")).toEqual([]);
      // B's cookie isn't used up from here, and what's remembered is B's.
      expect(browser.sentTo("/auth/refresh")).toEqual([]);
      expect(browser.cookie).toBe(cookie);
      expect(browser.alive(browser.cookie)).toBe(true);
      expect(browser.remembered()).toBe(remembered);
    });

    it("reloaded with its own person's cookie: still asks, since it can't tell", async () => {
      const one = await browser.openTab(broken(how));
      expect(await one.signIn("A")).toEqual({ ok: true });
      const again = await browser.reload(one);
      expect(await shown()).toEqual(NOBODY);
      await asksToSignIn(again);
      expect(await again.signIn("A")).toEqual({ ok: true });
      expect(await again.ask()).toBe("A");
    });

    it("signed in there while B signs in on another tab: it doesn't become B", async () => {
      const one = await browser.openTab(broken(how));
      expect(await one.signIn("A")).toEqual({ ok: true });
      const two = await signedIn("B");
      browser.expire("A");
      await asksToSignIn(one);
      await settled();
      expect(one.who()).toBeNull();
      expect(sentAs("B").every((s) => s.call === "POST /x")).toBe(true);
      expect(await two.ask()).toBe("B");
    });
  });

describe("a tab whose storage still holds A from before, and won't take a new value", () => {
  it("B signs in there, then A on another tab: reloaded, it isn't A's", async () => {
    const tab = await browser.openTab(broken("writing", "A"));
    if (tab.who()) tab.signOut();
    expect(await tab.signIn("B")).toEqual({ ok: true });
    expect(await tab.ask()).toBe("B");
    await signedIn("A");
    browser.sent = [];
    const again = await browser.reload(tab);
    expect(await shown()).toEqual(NOBODY);
    await asksToSignIn(again);
    await settled();
    expect(sentAs("A")).toEqual([]);
    expect(again.who()).toBeNull();
  });
});

describe("a browser with no tab storage at all", () => {
  it("reloaded while A's cookie is good: nobody, until A signs in again", async () => {
    await signedIn("A");
    const plain = globalThis.sessionStorage;
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      get: refuse,
    });
    try {
      vi.resetModules();
      const { useAuthStore } = await import("@/store/authStore");
      const { http } = await import("@/api/http");
      expect(useAuthStore.getState().userId).toBeNull();
      const asked = await http
        .post("/x")
        .catch((e: { code: string }) => e.code);
      expect(asked).toBe("not_signed_in");
      expect(useAuthStore.getState().userId).toBeNull();
      expect(await useAuthStore.getState().signIn("A", "pw")).toEqual({
        ok: true,
      });
      expect(await http.post<{ served: string }>("/x")).toEqual({
        served: "A",
      });
    } finally {
      Object.defineProperty(globalThis, "sessionStorage", {
        configurable: true,
        writable: true,
        value: plain,
      });
    }
  });
});

describe("a tab whose stored person is garbled", () => {
  for (const garbled of [
    "",
    "   ",
    "null",
    '{"user_id":"A"}',
    "A".repeat(5000),
  ])
    it(`${JSON.stringify(garbled.slice(0, 12))}: nobody from the start, and signing in mends it`, async () => {
      await signedIn("A");
      const remembered = browser.remembered();
      // Garbled until something is written over it.
      let fresh: string | null | undefined;
      const tab = await browser.openTab({
        kept: new Map([[TAB_USER, garbled]]),
        getItem: (k) =>
          k !== TAB_USER ? null : fresh === undefined ? garbled : fresh,
        setItem: (k, v) => void (k === TAB_USER && (fresh = v)),
        removeItem: () => void (fresh = null),
      });
      expect(await shown()).toEqual(NOBODY);
      expect(browser.remembered()).toBe(remembered);
      await asksToSignIn(tab);
      expect(await tab.signIn("A")).toEqual({ ok: true });
      expect(await tab.ask()).toBe("A");
      expect(whose(browser.cookie)).toBe("A");
    });
});
