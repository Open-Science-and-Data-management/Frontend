import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TURN_PATIENCE_MS } from "@/api/http";
import { playBrowser, whose } from "@/test/playedBrowser";

/**
 * A signs out while something before it is stuck, and B's sign-in goes ahead
 * of what's stuck. A's sign-out still reaches the server, with A's cookie and
 * before B's sign-in is sent, so it ends A's session whether or not B gets in
 * and never touches B's.
 */

const OUT = "DELETE /auth/sessions/current";
const IN = "POST /auth/sessions";
/** Longer than any sign-in should be kept waiting. */
const LONG = TURN_PATIENCE_MS * 2;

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
  expect(await tab.signIn(who)).toEqual({ ok: true });
  browser.sent = [];
  vi.useFakeTimers();
  return tab;
};
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const calls = () =>
  browser.sent.map((s) => `${s.call} with ${whose(s.cookie)}'s cookie`);
const REFUSED = { ok: false, error: expect.anything() };

for (const refused of [false, true]) {
  const password = refused ? "wrong" : "pw";
  /** How things stand once B's sign-in is over. */
  const isOver = (tab: { who: () => string | null }) => {
    expect(tab.who()).toBe(refused ? null : "B");
    expect(whose(browser.cookie)).toBe(refused ? null : "B");
    if (!refused) expect(browser.alive(browser.cookie)).toBe(true);
  };

  describe(`B's sign-in ${refused ? "refused" : "accepted"}`, () => {
    it("A's refresh stuck: signed out first, then B's sign-in", async () => {
      const tab = await signedIn("A");
      browser.expire("A");
      const stuck = browser.hold("POST /auth/refresh");
      void tab.ask();
      await stuck.arrived;
      browser.sent = [];
      tab.signOut();
      const entering = tab.signIn("B", password);
      await wait(LONG);
      expect(await entering).toEqual(refused ? REFUSED : { ok: true });
      expect(calls()).toEqual([
        `${OUT} with A's cookie`,
        `${IN} with null's cookie`,
      ]);
      isOver(tab);
      stuck.letGo();
      await wait(LONG);
      expect(calls()).toHaveLength(2);
      isOver(tab);
    });

    it("another tab keeping its turn: the same, and not again once it's over", async () => {
      const locks = browser.withLocks();
      const tab = await signedIn("A");
      const free = locks.keep();
      tab.signOut();
      const entering = tab.signIn("B", password);
      await wait(LONG);
      expect(await entering).toEqual(refused ? REFUSED : { ok: true });
      const both = [`${OUT} with A's cookie`, `${IN} with null's cookie`];
      expect(calls()).toEqual(both);
      expect(browser.hasSession("A")).toBe(false);
      isOver(tab);
      free();
      await wait(LONG);
      expect(calls()).toEqual(both);
      isOver(tab);
    });

    it("the sign-out itself slow once it goes: B's sign-in waits for its answer", async () => {
      const locks = browser.withLocks();
      const tab = await signedIn("A");
      locks.keep();
      const slow = browser.hold(OUT);
      tab.signOut();
      const entering = tab.signIn("B", password);
      await wait(TURN_PATIENCE_MS + 500);
      expect(calls()).toEqual([`${OUT} with A's cookie`]);
      slow.letGo();
      await wait(0);
      expect(await entering).toEqual(refused ? REFUSED : { ok: true });
      isOver(tab);
    });
  });
}

it("the sign-out never answered: B gets in, and its late answer leaves B's cookie", async () => {
  const tab = await signedIn("A");
  const stuck = browser.hold(OUT);
  tab.signOut();
  const entering = tab.signIn("B");
  await wait(LONG);
  expect(await entering).toEqual({ ok: true });
  expect(calls()).toEqual([`${OUT} with A's cookie`, `${IN} with A's cookie`]);
  stuck.letGo();
  await wait(LONG);
  expect(whose(browser.cookie)).toBe("B");
  expect(browser.alive(browser.cookie)).toBe(true);
  expect(browser.hasSession("A")).toBe(false);
});

it("control: nothing stuck, signed out and then in, once each", async () => {
  const tab = await signedIn("A");
  tab.signOut();
  expect(await tab.signIn("B")).toEqual({ ok: true });
  await wait(LONG);
  expect(calls()).toEqual([
    `${OUT} with A's cookie`,
    `${IN} with null's cookie`,
  ]);
});
