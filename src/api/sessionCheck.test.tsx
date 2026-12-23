import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageKey } from "@/store/persist";
import { playBrowser, settled, whose } from "@/test/playedBrowser";

/**
 * A tab opened anew has no person of its own: the browser's remembered
 * sign-in may be someone else's by now. Until its session is confirmed it
 * shows nobody's name or role, only that it's checking; then whoever the
 * server says, or the way to sign in.
 */

let browser: ReturnType<typeof playBrowser>;
let mounted: { root: Root; watch: MutationObserver }[] = [];
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  browser = playBrowser();
  // A whole record, as the real server gives one, for the header to draw.
  const played = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const answer = await played(input, init);
    const body = await answer
      .clone()
      .json()
      .catch(() => null);
    if (String(input).endsWith("/users/me") && body?.served) {
      const who = body.served as string;
      const me = { user_id: who, username: who, name: who, surname: "Probe" };
      return new Response(JSON.stringify({ ...me, role: "researcher" }));
    }
    if (!body?.user) return answer;
    body.user.surname = "Probe";
    body.user.role = "researcher";
    return new Response(JSON.stringify(body), { status: answer.status });
  });
});
afterEach(() => {
  for (const { root, watch } of mounted) {
    watch.disconnect();
    act(() => root.unmount());
  }
  mounted = [];
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const signedIn = async (who: string) => {
  const tab = await browser.openTab();
  if (tab.who()) tab.signOut();
  expect(await tab.signIn(who)).toEqual({ ok: true });
  await settled();
  return tab;
};
/** Makes the browser remember `who`, as a late write from another tab would. */
const remember = (who: string) =>
  localStorage.setItem(
    storageKey("auth"),
    JSON.stringify({
      state: {
        userId: who,
        user: {
          user_id: who,
          username: who,
          name: who,
          surname: "Probe",
          role: "committee",
        },
      },
      version: 4,
    }),
  );

/**
 * A tab opened anew at `path`, drawn from its first moment; `shown` lists
 * every name its page has ever had in it, attributes included.
 */
let where = "";
const Where = () => {
  where = useLocation().pathname;
  return null;
};
const openAt = async (path: string, names: string[]) => {
  const tab = await browser.openTab();
  const root = document.createElement("div");
  document.body.append(root);
  const shown = new Set<string>();
  const look = () => {
    for (const n of names) if (root.outerHTML.includes(n)) shown.add(n);
  };
  const watch = new MutationObserver(look);
  watch.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  const { default: App } = await import("@/App");
  const app = createRoot(root);
  mounted.push({ root: app, watch });
  await act(async () =>
    app.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
          <Where />
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
  look();
  return { tab, root, shown };
};
const checking = (root: HTMLElement) =>
  root.querySelector('[role="status"][aria-busy="true"]') !== null;
const signInForm = (root: HTMLElement) =>
  root.querySelector("#login-password") !== null;
const accountOf = (root: HTMLElement) =>
  root.querySelector("[aria-label*='Probe']")?.getAttribute("aria-label") ??
  null;
const flush = () => act(async () => settled());

describe("a tab opened anew while the browser remembers someone", () => {
  it("their cookie good, its answer slow: checking all along, then them", async () => {
    await signedIn("Anna");
    const slow = browser.hold("POST /auth/refresh");
    const { root, shown } = await openAt("/settings", ["Anna"]);
    await slow.arrived;
    for (let i = 0; i < 3; i++) await flush();
    expect(checking(root)).toBe(true);
    expect(signInForm(root)).toBe(false);
    expect(shown).toEqual(new Set());
    slow.letGo();
    await flush();
    expect(checking(root)).toBe(false);
    expect(accountOf(root)).toContain("Anna");
    // Still where the link led.
    expect(where).toBe("/settings");
  });

  it("the cookie someone else's: never shows the remembered one, then the server's", async () => {
    await signedIn("Bobby");
    remember("Anna");
    const slow = browser.hold("POST /auth/refresh");
    const { root, shown } = await openAt("/settings", ["Anna", "Bobby"]);
    await slow.arrived;
    await flush();
    expect(shown).toEqual(new Set());
    slow.letGo();
    await flush();
    expect(accountOf(root)).toContain("Bobby");
    expect(shown).toEqual(new Set(["Bobby"]));
    expect(JSON.parse(browser.remembered()!).state.userId).toBe("Bobby");
  });

  it("no cookie: checking, then the sign-in page, never them", async () => {
    remember("Anna");
    const { root, shown } = await openAt("/settings", ["Anna"]);
    await flush();
    expect(signInForm(root)).toBe(true);
    expect(shown).toEqual(new Set());
    expect(browser.sentTo("/auth/refresh")).toHaveLength(1);
  });

  it("the refresh refused: the sign-in page, never them", async () => {
    await signedIn("Anna");
    // A cookie the server no longer takes.
    browser.cookie = "refresh:Anna:999";
    const { root, shown } = await openAt("/settings", ["Anna"]);
    await flush();
    expect(signInForm(root)).toBe(true);
    expect(shown).toEqual(new Set());
  });

  it("the refresh failing on the way: the sign-in page, never them", async () => {
    await signedIn("Anna");
    const played = globalThis.fetch;
    vi.stubGlobal("fetch", (input: string, init?: RequestInit) =>
      String(input).endsWith("/auth/refresh")
        ? Promise.reject(new TypeError("Failed to fetch"))
        : played(input, init),
    );
    const { root, shown } = await openAt("/settings", ["Anna"]);
    await flush();
    expect(signInForm(root)).toBe(true);
    expect(shown).toEqual(new Set());
  });

  it("opened at the sign-in page: checking there too, then home as them", async () => {
    await signedIn("Anna");
    const slow = browser.hold("POST /auth/refresh");
    const { root, shown } = await openAt("/login", ["Anna"]);
    await slow.arrived;
    await flush();
    expect(checking(root)).toBe(true);
    expect(shown).toEqual(new Set());
    slow.letGo();
    await flush();
    expect(signInForm(root)).toBe(false);
    expect(accountOf(root)).toContain("Anna");
  });

  it("what's remembered isn't written while checking, nor marked as checking", async () => {
    await signedIn("Anna");
    const before = browser.remembered();
    const slow = browser.hold("POST /auth/refresh");
    await openAt("/settings", ["Anna"]);
    await slow.arrived;
    expect(browser.remembered()).toBe(before);
    slow.letGo();
    await flush();
    expect(Object.keys(JSON.parse(browser.remembered()!).state)).toEqual([
      "userId",
      "user",
    ]);
  });
});

describe("while checking", () => {
  it("something asked for in the remembered person's name isn't sent as the server's", async () => {
    await signedIn("Bobby");
    remember("Anna");
    const slow = browser.hold("POST /auth/refresh");
    const tab = await browser.openTab();
    await slow.arrived;
    const asked = tab.ask();
    slow.letGo();
    expect(await asked).toBe("not_signed_in");
    await settled();
    expect(browser.sentTo("/x")).toEqual([]);
    expect(tab.who()).toBe("Bobby");
  });
});

describe("control: as before", () => {
  it("the tab's own person, reloaded: shown at once, nothing asked first", async () => {
    const tab = await signedIn("Anna");
    await browser.reload(tab);
    browser.sent = [];
    const { useAuthStore } = await import("@/store/authStore");
    expect(useAuthStore.getState().userId).toBe("Anna");
    expect(useAuthStore.getState().checking).toBe(false);
    expect(browser.sentTo("/auth/refresh")).toEqual([]);
  });

  it("a tab opened anew with nobody remembered: the sign-in page, nothing asked", async () => {
    const { root } = await openAt("/settings", []);
    await flush();
    expect(signInForm(root)).toBe(true);
    expect(browser.sent).toEqual([]);
  });

  it("tab storage blocked: nobody, no refresh, as the fail-closed policy says", async () => {
    await signedIn("Anna");
    const kept = new Map<string, string>();
    const refuse = () => {
      throw new DOMException("Denied", "SecurityError");
    };
    browser.sent = [];
    const tab = await browser.openTab({
      kept,
      getItem: refuse,
      setItem: refuse,
      removeItem: refuse,
    });
    await settled();
    expect(tab.who()).toBeNull();
    expect(browser.sentTo("/auth/refresh")).toEqual([]);
    expect(whose(browser.cookie)).toBe("Anna");
  });
});
