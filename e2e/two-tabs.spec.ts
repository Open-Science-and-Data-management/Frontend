import {
  test as base,
  expect,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { requireAccounts, type Who } from "./support";
import { ownerOf, startTabsProxy, type TabsProxy } from "./tabs-proxy";

/**
 * Tabs of one browser signing in, refreshing and signing out, on a secure
 * origin where they take turns for the refresh cookie with Web Locks (see
 * tabs-proxy.ts). What the unit tests play with a pretend browser, here with
 * Chromium's own cookies, locks and aborts, against the real backend.
 *
 * Each test has its own proxy, on its own port (so its own origin, storage
 * and locks), and its own browser context: its pages are tabs of one
 * browser. Where a test needs a request to hang, the proxy keeps its answer
 * after the server has acted on it; the test checks the order things
 * happened in, from the proxy's notes, rather than how long they took.
 */

const NAME = { researcher: "Researcher E2E", committee: "Committee E2E" };
const REFRESH = "POST /api/auth/refresh";
const SIGN_IN = "POST /api/auth/sessions";
const SIGN_OUT = "DELETE /api/auth/sessions/current";

interface Tabs {
  context: BrowserContext;
  /** A new tab at `path`, on a secure origin with Web Locks, or the test fails. */
  open: (path?: string) => Promise<Page>;
  /** Every name the tab has ever shown, from before its first paint. */
  seen: (page: Page) => Set<string>;
  /** The refresh cookie the browser holds. */
  cookie: () => Promise<string | null>;
}

const test = base.extend<{ door: TabsProxy; tabs: Tabs }>({
  // eslint-disable-next-line no-empty-pattern
  door: async ({}, provide) => {
    const door = await startTabsProxy();
    await provide(door);
    await door.close();
  },
  tabs: async ({ browser, door: proxy }, provide) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    await context.addInitScript(() =>
      localStorage.setItem(
        "dmp-researcher/locale",
        JSON.stringify({ state: { locale: "en" }, version: 0 }),
      ),
    );
    const seen = new Map<Page, Set<string>>();
    const names = Object.values(NAME);
    await provide({
      context,
      open: async (path = "/welcome") => {
        const page = await context.newPage();
        const shown = new Set<string>();
        seen.set(page, shown);
        await page.exposeBinding("__shown", (_source, name: string) =>
          shown.add(name),
        );
        await page.addInitScript((names: string[]) => {
          const look = () => {
            const html = document.documentElement?.outerHTML ?? "";
            for (const name of names)
              if (html.includes(name))
                void (
                  window as never as { __shown: (n: string) => void }
                ).__shown(name);
          };
          new MutationObserver(look).observe(document, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
          });
        }, names);
        await page.goto(proxy.origin + path);
        expect(
          await page.evaluate(() => ({
            secure: isSecureContext,
            locks: typeof navigator.locks?.request === "function",
          })),
          "a secure context with Web Locks",
        ).toEqual({ secure: true, locks: true });
        return page;
      },
      seen: (page) => seen.get(page)!,
      cookie: async () =>
        (await context.cookies(proxy.origin + "/api/auth")).find(
          (c) => c.name === "refresh_token",
        )?.value ?? null,
    });
    await context.close();
  },
});

test.beforeEach(() => requireAccounts("researcher", "committee"));

const account = (who: Who) => ({
  username: process.env[`E2E_${who.toUpperCase()}_USERNAME`]!,
  password: process.env[`E2E_${who.toUpperCase()}_PASSWORD`]!,
});

/** Fills in and sends the sign-in form the tab is on, as it is. */
const send = async (page: Page, who: Who) => {
  await page.locator("#login-username").fill(account(who).username);
  await page.locator("#login-password").fill(account(who).password);
  await page.locator('form button[type="submit"]').click();
};
/** Signs in through the form, in this tab. */
const signIn = async (page: Page, who: Who) => {
  await page.goto(new URL("/login", page.url()).href);
  await send(page, who);
  await expect(page).not.toHaveURL(/\/login/);
};
const signOut = async (page: Page) => {
  await page.getByRole("button", { name: /^Account:/ }).click();
  await page.getByText("Sign out", { exact: true }).click();
};
/** The account the tab's header shows, if any. */
const shown = (page: Page) =>
  page.evaluate(
    () =>
      document
        .querySelector('[aria-label^="Account:"]')
        ?.getAttribute("aria-label") ?? null,
  );
const showing = (page: Page, who: Who | null) =>
  expect
    .poll(() => shown(page))
    .toEqual(who ? expect.stringContaining(NAME[who]) : null);

/** The app's own refresh, in the tab: what came of it. */
const refresh = (page: Page) =>
  page.evaluate(() =>
    import("/src/api/http.ts" as string).then((client) =>
      client.refreshSession().then(
        (session: { user?: { name?: string } } | null) =>
          session ? `ok ${session.user?.name}` : "none",
        (error: { code?: string }) => `error ${error.code}`,
      ),
    ),
  );
/** Starts the app's refresh in the tab; `refreshed` says what came of it. */
const startRefresh = (page: Page) =>
  page.evaluate(() => {
    const tab = window as unknown as { refreshed?: string };
    tab.refreshed = "still waiting";
    void import("/src/api/http.ts" as string).then((client) =>
      client.refreshSession().then(
        (session: unknown) => (tab.refreshed = session ? "ok" : "none"),
        (error: { code?: string }) => (tab.refreshed = `error ${error.code}`),
      ),
    );
  });
const refreshed = (page: Page) =>
  page.evaluate(() => (window as { refreshed?: string }).refreshed);

/** The latest request to `call` the proxy has seen, as its notes name it. */
const latest = (proxy: TabsProxy, call: string) =>
  proxy.events
    .filter((e) => e.startsWith(`${call}#`) && e.endsWith(" arrived"))
    .at(-1)!
    .replace(/ arrived$/, "");
/**
 * B's request went out when A's was given up on, so when the cookie lock was
 * let go: not a second or more later, when B would have stopped waiting for
 * its turn (`TURN_PATIENCE_MS`, 5 s, against A's 4 s). The browser gives up
 * on A and sends B on another connection; the proxy may note the two a few
 * milliseconds out of order, hence the window.
 */
const wentWhenGivenUp = (proxy: TabsProxy, givenUp: string, sent: string) => {
  const gap = proxy.after(givenUp, sent);
  expect(gap, proxy.events.join("\n")).toBeDefined();
  expect(gap!).toBeGreaterThan(-250);
  expect(gap!).toBeLessThan(500);
};
const noted = (proxy: TabsProxy, event: string) =>
  expect.poll(() => proxy.events).toContain(event);

test("1: a secure context with Web Locks, and the cookie Secure", async ({
  tabs,
}) => {
  const page = await tabs.open();
  expect(
    await page.evaluate(() => ({
      secure: isSecureContext,
      locks: typeof navigator.locks?.request === "function",
    })),
  ).toEqual({ secure: true, locks: true });
  await signIn(page, "researcher");
  const cookie = (await tabs.context.cookies()).find(
    (c) => c.name === "refresh_token",
  );
  expect(cookie?.secure).toBe(true);
  expect(cookie?.httpOnly).toBe(true);
});

test("2: one person, two tabs refreshing at once: the second waits its turn, and both stay in", async ({
  tabs,
  door: proxy,
}) => {
  const one = await tabs.open();
  await signIn(one, "researcher");
  const two = await tabs.open("/settings");
  await showing(two, "researcher");
  const held = proxy.next(REFRESH, "hold");
  await startRefresh(one);
  await held.arrived;
  const first = latest(proxy, REFRESH);
  await startRefresh(two);
  // The second tab's refresh waits for the cookie lock, and isn't sent.
  await expect
    .poll(() =>
      two.evaluate(async () =>
        (await navigator.locks.query()).pending?.some(
          (lock) => lock.name === "thai-dmp:auth-refresh",
        ),
      ),
    )
    .toBe(true);
  expect(latest(proxy, REFRESH)).toBe(first);
  held.release();
  await expect.poll(() => refreshed(one)).toBe("ok");
  await expect.poll(() => refreshed(two)).toBe("ok");
  const second = latest(proxy, REFRESH);
  expect(second).not.toBe(first);
  expect(proxy.after(`${first} answered`, `${second} arrived`)).toBeGreaterThan(
    0,
  );
  await showing(one, "researcher");
  await showing(two, "researcher");
  expect(await ownerOf(await tabs.cookie())).toBe("Researcher");
});

test("3: signed out on one tab: the other finds out, and a new tab asks to sign in", async ({
  tabs,
  door: proxy,
}) => {
  const one = await tabs.open();
  await signIn(one, "researcher");
  const two = await tabs.open("/settings");
  await showing(two, "researcher");
  await signOut(one);
  await noted(proxy, `${SIGN_OUT}#1 answered`);
  await showing(one, null);
  // Its access token lives on until it expires; its session doesn't.
  expect(await refresh(two)).toBe("none");
  await two.reload();
  await expect(two).toHaveURL(/\/login/);
  await showing(two, null);
  const three = await tabs.open("/dmps");
  await expect(three).toHaveURL(/\/login/);
  expect(tabs.seen(three).size).toBe(0);
});

test("4: B signs in on another tab: A's tab signs out, never shown as B", async ({
  tabs,
}) => {
  const two = await tabs.open("/login");
  const one = await tabs.open();
  await signIn(one, "researcher");
  await send(two, "committee");
  await expect(two).not.toHaveURL(/\/login/);
  await showing(two, "committee");
  expect(await refresh(one)).toBe("none");
  await showing(one, null);
  expect(tabs.seen(one)).not.toContain(NAME.committee);
});

test("5: a new tab shows whoever the server confirms, never who was remembered", async ({
  tabs,
}) => {
  const one = await tabs.open();
  await signIn(one, "researcher");
  // The cookie A's: A.
  const two = await tabs.open("/settings");
  await showing(two, "researcher");
  expect(tabs.seen(two)).not.toContain(NAME.committee);
  // The cookie someone else's, A still remembered: never A.
  const backend = process.env.E2E_BASE_URL ?? "http://localhost:5173";
  const res = await fetch(new URL("/api/auth/sessions", backend), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(account("committee")),
  });
  const token = /refresh_token=([^;]+)/.exec(
    res.headers.get("set-cookie") ?? "",
  )?.[1];
  expect(token).toBeTruthy();
  await tabs.context.clearCookies({ name: "refresh_token" });
  await tabs.context.addCookies([
    {
      name: "refresh_token",
      value: token!,
      domain: "localhost",
      path: "/api/auth",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  const three = await tabs.open("/settings");
  await showing(three, "committee");
  await expect(three).toHaveURL(/\/settings$/);
  expect(tabs.seen(three)).not.toContain(NAME.researcher);
});

test("6: A's refresh never answered: given up on, and B's sign-in waits for it, not after", async ({
  tabs,
  door: proxy,
}) => {
  const two = await tabs.open("/login");
  const one = await tabs.open();
  await signIn(one, "researcher");
  const held = proxy.next(REFRESH, "hold");
  await startRefresh(one);
  await held.arrived;
  const stuck = latest(proxy, REFRESH);
  await send(two, "committee");
  await expect(two).not.toHaveURL(/\/login/);
  await expect.poll(() => refreshed(one)).toBe("error network");
  wentWhenGivenUp(proxy, `${stuck} cancelled`, `${SIGN_IN}#2 arrived`);
  // A network failure, not a sign-out.
  await showing(one, "researcher");
  held.release();
  expect(await refresh(two)).toBe("ok Committee");
  expect(await ownerOf(await tabs.cookie())).toBe("Committee");
});

test("7: A's sign-out never answered: B's sign-in goes after it's given up on, and B keeps its session", async ({
  tabs,
  door: proxy,
}) => {
  const two = await tabs.open("/login");
  const one = await tabs.open();
  await signIn(one, "researcher");
  const held = proxy.next(SIGN_OUT, "hold");
  await signOut(one);
  await held.arrived;
  await showing(one, null);
  await send(two, "committee");
  await expect(two).not.toHaveURL(/\/login/);
  wentWhenGivenUp(proxy, `${SIGN_OUT}#1 cancelled`, `${SIGN_IN}#2 arrived`);
  held.release();
  expect(await refresh(two)).toBe("ok Committee");
  await showing(two, "committee");
  expect(await ownerOf(await tabs.cookie())).toBe("Committee");
});

test("8: A's sign-in never answered: A's form says so, B gets in, and the cookie is B's", async ({
  tabs,
  door: proxy,
}) => {
  const one = await tabs.open("/login");
  const two = await tabs.open("/login");
  const held = proxy.next(SIGN_IN, "hold");
  await send(one, "researcher");
  await held.arrived;
  await send(two, "committee");
  await expect(two).not.toHaveURL(/\/login/);
  await expect(one.getByRole("alert")).toContainText(
    "Couldn't reach the server",
  );
  await expect(one).toHaveURL(/\/login/);
  wentWhenGivenUp(proxy, `${SIGN_IN}#1 cancelled`, `${SIGN_IN}#2 arrived`);
  held.release();
  await showing(one, null);
  expect(await refresh(two)).toBe("ok Committee");
  expect(await ownerOf(await tabs.cookie())).toBe("Committee");
  expect(tabs.seen(one)).not.toContain(NAME.researcher);
});

test("9: A's refresh, its headers in and its body stuck: the cookie as the headers left it, and the lock let go", async ({
  tabs,
  door: proxy,
}) => {
  const two = await tabs.open("/login");
  const one = await tabs.open();
  await signIn(one, "researcher");
  const before = await tabs.cookie();
  const held = proxy.next(REFRESH, "headers");
  await startRefresh(one);
  await held.arrived;
  const stuck = latest(proxy, REFRESH);
  await expect.poll(() => tabs.cookie()).not.toBe(before);
  await send(two, "committee");
  await expect(two).not.toHaveURL(/\/login/);
  await expect.poll(() => refreshed(one)).toBe("error network");
  wentWhenGivenUp(proxy, `${stuck} cancelled`, `${SIGN_IN}#2 arrived`);
  held.release();
  expect(await refresh(two)).toBe("ok Committee");
  expect(await ownerOf(await tabs.cookie())).toBe("Committee");
});

test("10: a new tab's check not answered: it says so, shows nobody, and trying again shows who the server confirms", async ({
  tabs,
  door: proxy,
}) => {
  const one = await tabs.open();
  await signIn(one, "researcher");
  // Lost on the way: the server never turned the cookie, so trying again
  // can still use it.
  const held = proxy.next(REFRESH, "lose");
  const two = await tabs.open("/settings");
  await held.arrived;
  const failed = two.locator('[data-session-check="failed"]');
  await expect(failed).toBeVisible();
  await expect(two.locator("[data-session-check-action]")).toHaveCount(2);
  expect(tabs.seen(two).size).toBe(0);
  held.release();
  await two.locator('[data-session-check-action="retry"]').click();
  await showing(two, "researcher");
  await expect(two).toHaveURL(/\/settings$/);
});
