import { expect, test, type Browser, type Page } from "@playwright/test";
import { requireAccounts, signIn, unique } from "./support";
import {
  editorOf,
  lookAgain,
  makePlans,
  openByLink,
  retype,
  saved,
  serverDraft,
} from "./plan-helpers";

/**
 * Clashes between two sessions on one plan (audit F8). The tab that saves
 * second is shown, for each part both tabs changed, the value before, its
 * own and the saved one. Nothing is saved over either until a pick is made
 * for every part and applied; parts only one tab changed are merged.
 */

const panel = (page: Page) =>
  page.getByRole("region", { name: "This plan was also changed somewhere else" });

/** The pick buttons for one clashing part, by its label. */
const pick = (page: Page, label: string, side: "Keep mine" | "Keep server") =>
  panel(page)
    .getByRole("group", { name: label, exact: true })
    .getByRole("button", { name: side, exact: true });

/** Moves to another screen inside the app, as a link in it does: no reload. */
const goInApp = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);

/** One plan open in two tabs of one signed-in browser. */
const twoTabs = async (browser: Browser, id: string) => {
  const context = await browser.newContext();
  const tab1 = await context.newPage();
  await signIn(tab1, "researcher");
  await openByLink(tab1, id);
  const tab2 = await context.newPage();
  await openByLink(tab2, id);
  return { context, tab1, tab2 };
};

test.describe("clashing edits from two tabs (F8)", () => {
  test.beforeEach(() => requireAccounts("researcher"));

  for (const side of ["Keep mine", "Keep server"] as const) {
    test(`same field in two tabs: the clash is shown, and ${side} is what's saved`, async ({
      browser,
      request,
    }) => {
      const title = unique("E2E clash");
      const { api, ids } = await makePlans(request, title);
      const { context, tab1, tab2 } = await twoTabs(browser, ids[0]);

      await retype(tab1, "#title", `${title} from tab 1`);
      await saved(tab1);
      await retype(tab2, "#title", `${title} from tab 2`);

      // Tab 2's save met tab 1's: before, this tab's and the saved value.
      const clash = panel(tab2).locator('[data-conflict="title"]');
      await expect(clash).toBeVisible({ timeout: 15_000 });
      await expect(clash).toContainText(title);
      await expect(clash).toContainText(`${title} from tab 1`);
      await expect(clash).toContainText(`${title} from tab 2`);
      await expect(tab2.getByText("Not saved: waiting for your choices")).toBeVisible();
      // Nothing written over meanwhile: the server keeps tab 1's, the
      // editor tab 2's, and Apply waits for a pick.
      expect((await serverDraft(api, ids[0])).title).toBe(`${title} from tab 1`);
      await expect(tab2.locator("#title")).toHaveValue(`${title} from tab 2`);
      const apply = panel(tab2).getByRole("button", { name: "Apply" });
      await expect(apply).toBeDisabled();

      await pick(tab2, "Title", side).click();
      await apply.click();
      await saved(tab2);
      await expect(panel(tab2)).toBeHidden();

      const expected = side === "Keep mine" ? `${title} from tab 2` : `${title} from tab 1`;
      const draft = await serverDraft(api, ids[0]);
      expect(draft.title).toBe(expected);
      expect(draft.description).toBe(`About ${title}`);
      await expect(tab2.locator("#title")).toHaveValue(expected);
      await lookAgain(tab1);
      await expect(tab1.locator("#title")).toHaveValue(expected);
      await context.close();
    });
  }

  test("several clashes are picked one by one; parts only one tab changed are kept", async ({
    browser,
    request,
  }) => {
    const title = unique("E2E clashes");
    const { api, ids } = await makePlans(request, title);
    const { context, tab1, tab2 } = await twoTabs(browser, ids[0]);

    await retype(tab1, "#title", `${title} from tab 1`);
    await retype(tab1, "#description", "Description from tab 1");
    await tab1.locator("#end_date").fill("2028-06-30"); // only tab 1
    await saved(tab1);
    await retype(tab2, "#title", `${title} from tab 2`);
    await retype(tab2, "#description", "Description from tab 2");
    await tab2.locator("#begin_date").fill("2027-01-15"); // only tab 2

    await expect(panel(tab2).locator("[data-conflict]")).toHaveCount(2, { timeout: 15_000 });
    await expect(panel(tab2).getByText("2 left to choose")).toBeVisible();
    // The part only tab 1 changed is already in tab 2's editor.
    await expect(tab2.locator("#end_date")).toHaveValue("2028-06-30");

    const apply = panel(tab2).getByRole("button", { name: "Apply" });
    await pick(tab2, "Title", "Keep mine").click();
    await expect(apply).toBeDisabled();
    await pick(tab2, "Description", "Keep server").click();
    await apply.click();
    await saved(tab2);

    const draft = await serverDraft(api, ids[0]);
    expect(draft.title).toBe(`${title} from tab 2`);
    expect(draft.description).toBe("Description from tab 1");
    expect(String(draft.begin_date)).toContain("2027-01-15");
    expect(String(draft.end_date)).toContain("2028-06-30");
    await lookAgain(tab1);
    await expect(tab1.locator("#title")).toHaveValue(`${title} from tab 2`);
    await expect(tab1.locator("#begin_date")).toHaveValue("2027-01-15");
    await context.close();
  });

  test("a clash in A waits while the person works in B, and is there again on Back to A", async ({
    browser,
    request,
  }) => {
    const [a, b] = [unique("E2E clash A"), unique("E2E clash B")];
    const { api, ids } = await makePlans(request, a, b);
    const { context, tab1, tab2 } = await twoTabs(browser, ids[0]);

    // A clash on A's title in tab 2.
    await retype(tab1, "#title", `${a} from tab 1`);
    await saved(tab1);
    await retype(tab2, "#title", `${a} from tab 2`);
    await expect(panel(tab2).locator('[data-conflict="title"]')).toBeVisible({ timeout: 15_000 });

    // To B inside the app: B's own plan, with none of A's clash.
    await goInApp(tab2, editorOf(ids[1]));
    await expect(tab2).toHaveURL(editorOf(ids[1]));
    await expect(tab2.locator("#title")).toHaveValue(b);
    await expect(panel(tab2)).toBeHidden();
    await retype(tab2, "#title", `${b} edited`);
    await saved(tab2);
    expect((await serverDraft(api, ids[1])).title).toBe(`${b} edited`);
    // A was not saved over while the person was away.
    expect((await serverDraft(api, ids[0])).title).toBe(`${a} from tab 1`);

    // Back to A: its clash, and tab 2's own edit, are there as left.
    await tab2.goBack();
    await expect(tab2).toHaveURL(editorOf(ids[0]));
    const clash = panel(tab2).locator('[data-conflict="title"]');
    await expect(clash).toBeVisible();
    await expect(clash).toContainText(`${a} from tab 1`);
    await expect(clash).toContainText(`${a} from tab 2`);
    await expect(tab2.locator("#title")).toHaveValue(`${a} from tab 2`);
    await expect(tab2.getByText("Not saved: waiting for your choices")).toBeVisible();

    await pick(tab2, "Title", "Keep mine").click();
    await panel(tab2).getByRole("button", { name: "Apply" }).click();
    await saved(tab2);
    await expect(panel(tab2)).toBeHidden();
    expect((await serverDraft(api, ids[0])).title).toBe(`${a} from tab 2`);
    // B kept its own edit, untouched by A's.
    expect((await serverDraft(api, ids[1])).title).toBe(`${b} edited`);
    await context.close();
  });
});
