import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { apiAs, planUrl, requireAccounts, signIn, unique } from "./support";

/**
 * Which plan a tab is on (audit F5), with the editor's autosave (F1, F22)
 * and its merge (F8) underneath. Every plan screen carries the plan's id in
 * its URL, so tabs, reloads and links each stay on their own plan.
 *
 * Plans are made through the API; the tests then work in the UI and check
 * what reached the server through the API again.
 */

type Api = Awaited<ReturnType<typeof apiAs>>;

const makePlans = async (request: APIRequestContext, ...titles: string[]) => {
  const api = await apiAs(request, "researcher");
  const project = await api.post("/projects", {
    project_name: unique("E2E identity project"),
    description: "Created by the end-to-end tests",
  });
  const ids: string[] = [];
  for (const title of titles) {
    const plan = await api.post("/dmps", { project_id: project.project_id });
    await api.put(`/dmps/${plan.dmp_id}/draft`, {
      draft_revision: plan.draft_revision ?? 0,
      draft: { title, description: `About ${title}` },
    });
    ids.push(plan.dmp_id);
  }
  return { api, ids };
};

/** The draft as the server has it. */
const serverDraft = async (api: Api, id: string) =>
  (await api.get(`/dmps/${id}?include=draft`)).draft as {
    title?: string;
    description?: string;
  };

const editorOf = (id: string) => `/dmp/${encodeURIComponent(id)}/edit`;

/** Opens a plan's editor with a full page load, as a link or bookmark would. */
const openByLink = async (page: Page, id: string) => {
  await page.goto(editorOf(id));
  await expect(page).toHaveURL(planUrl("edit"));
  await expect(page.locator("#title")).toBeVisible();
};

/** Types into a field the way a person does, replacing what's there. */
const retype = async (page: Page, selector: string, value: string) => {
  const field = page.locator(selector);
  await field.click();
  await field.fill(value);
};

/** Waits until the editor says everything is saved. */
const saved = (page: Page) =>
  expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 15_000,
  });

/** Tells the page it's been looked at again, as switching back to it does. */
const lookAgain = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

test.describe("plan identity across tabs, reloads and links (F5)", () => {
  test.beforeEach(() => requireAccounts("researcher"));

  test("two tabs, two plans: edits stay with their own plan", async ({
    browser,
    request,
  }) => {
    const [a, b] = [unique("E2E plan A"), unique("E2E plan B")];
    const { api, ids } = await makePlans(request, a, b);
    // One browser, so both tabs share localStorage, as real tabs do.
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    await signIn(tab1, "researcher");
    await openByLink(tab1, ids[0]);
    const tab2 = await context.newPage();
    await openByLink(tab2, ids[1]);

    await expect(tab1.locator("#title")).toHaveValue(a);
    await expect(tab2.locator("#title")).toHaveValue(b);

    await retype(tab1, "#title", `${a} edited in tab 1`);
    await retype(tab2, "#title", `${b} edited in tab 2`);
    await saved(tab1);
    await saved(tab2);

    expect((await serverDraft(api, ids[0])).title).toBe(`${a} edited in tab 1`);
    expect((await serverDraft(api, ids[1])).title).toBe(`${b} edited in tab 2`);
    // Neither tab was moved onto the other's plan.
    await expect(tab1).toHaveURL(editorOf(ids[0]));
    await expect(tab2).toHaveURL(editorOf(ids[1]));
    await expect(tab1.locator("#title")).toHaveValue(`${a} edited in tab 1`);
    await context.close();
  });

  test("a reload stays on its plan, whatever another tab opened last", async ({
    browser,
    request,
  }) => {
    const [a, b] = [unique("E2E reload A"), unique("E2E reload B")];
    const { ids } = await makePlans(request, a, b);
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    await signIn(tab1, "researcher");
    await openByLink(tab1, ids[0]);
    // The other tab opens B after, so B is the browser's last-open plan.
    const tab2 = await context.newPage();
    await openByLink(tab2, ids[1]);

    await tab1.reload();
    await expect(tab1).toHaveURL(editorOf(ids[0]));
    await expect(tab1.locator("#title")).toHaveValue(a);
    await context.close();
  });

  test("a link to a plan opens that plan in a new browser", async ({
    browser,
    request,
  }) => {
    const [a, b] = [unique("E2E link A"), unique("E2E link B")];
    const { ids } = await makePlans(request, a, b);
    // Somebody had B open...
    const first = await browser.newContext();
    const before = await first.newPage();
    await signIn(before, "researcher");
    await openByLink(before, ids[1]);
    await first.close();
    // ...and A's link is opened in a browser that's never seen either.
    const fresh = await browser.newContext();
    const page = await fresh.newPage();
    await signIn(page, "researcher");
    await openByLink(page, ids[0]);
    await expect(page.locator("#title")).toHaveValue(a);
    await fresh.close();
  });

  test("Back after archiving shows the plan archived, not its editor", async ({
    page,
    request,
  }) => {
    const title = unique("E2E archive");
    const { ids } = await makePlans(request, title);
    await signIn(page, "researcher");
    await openByLink(page, ids[0]);

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Archive draft" })
      .click();
    await expect(page).toHaveURL(/\/$/);

    await page.goBack();
    await expect(page).toHaveURL(editorOf(ids[0]));
    await expect(page.getByText("This plan is archived")).toBeVisible();
    await expect(page.locator("#title")).toHaveCount(0);
  });

  test("an old URL goes to the last-open plan, query and all", async ({
    page,
    request,
  }) => {
    const title = unique("E2E legacy");
    const { ids } = await makePlans(request, title);
    await signIn(page, "researcher");
    await openByLink(page, ids[0]);
    await page.goto("/dmp/create?section=general&field=title");
    await expect(page).toHaveURL(
      `${editorOf(ids[0])}?section=general&field=title`,
    );
    await expect(page.locator("#title")).toHaveValue(title);
  });

  test("an unknown plan says so, rather than showing another", async ({
    page,
    request,
  }) => {
    const title = unique("E2E known");
    const { ids } = await makePlans(request, title);
    await signIn(page, "researcher");
    await openByLink(page, ids[0]);
    await page.goto(editorOf("00000000-0000-4000-8000-000000000000"));
    await expect(page.getByText("This plan can't be found")).toBeVisible();
    await expect(page.locator("#title")).toHaveCount(0);
  });
});

test.describe("races and conflicts (F5, F8)", () => {
  test.beforeEach(() => requireAccounts("researcher"));

  test("a slow answer for the plan left behind doesn't land on the next", async ({
    page,
    request,
  }) => {
    const [a, b] = [unique("E2E slow A"), unique("E2E slow B")];
    const { api, ids } = await makePlans(request, a, b);
    await signIn(page, "researcher");

    // Opening A takes 3 seconds; B answers at once.
    let held = 0;
    await page.route(`**/api/dmps/${ids[0]}?*`, async (route) => {
      if (route.request().method() === "GET") {
        held += 1;
        await new Promise((r) => setTimeout(r, 3_000));
      }
      await route.continue();
    });
    await page.evaluate((path) => {
      history.pushState({}, "", path);
      dispatchEvent(new PopStateEvent("popstate"));
    }, editorOf(ids[0]));
    // A's request is on its way (the editor may already show the copy from
    // the plan list meanwhile); the person moves on to B before it answers.
    await expect.poll(() => held).toBeGreaterThan(0);
    await page.evaluate((path) => {
      history.pushState({}, "", path);
      dispatchEvent(new PopStateEvent("popstate"));
    }, editorOf(ids[1]));
    await expect(page.locator("#title")).toHaveValue(b);

    // A's answer arrives now...
    await page.waitForTimeout(3_500);
    // ...and B is untouched, on screen and on the server.
    await expect(page).toHaveURL(editorOf(ids[1]));
    await expect(page.locator("#title")).toHaveValue(b);
    await retype(page, "#title", `${b} edited`);
    await saved(page);
    expect((await serverDraft(api, ids[1])).title).toBe(`${b} edited`);
    expect((await serverDraft(api, ids[0])).title).toBe(a);
  });

  test("one plan in two tabs: edits to different fields both survive", async ({
    browser,
    request,
  }) => {
    const title = unique("E2E merge");
    const { api, ids } = await makePlans(request, title);
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    await signIn(tab1, "researcher");
    await openByLink(tab1, ids[0]);
    const tab2 = await context.newPage();
    await openByLink(tab2, ids[0]);

    await retype(tab1, "#title", `${title} (tab 1)`);
    await saved(tab1);
    // Tab 2 still has the copy from before tab 1's save.
    await retype(tab2, "#description", "Written in tab 2");
    await saved(tab2);

    const draft = await serverDraft(api, ids[0]);
    expect(draft.title).toBe(`${title} (tab 1)`);
    expect(draft.description).toBe("Written in tab 2");
    // Tab 1 picks up tab 2's edit when it's looked at again.
    await lookAgain(tab1);
    await expect(tab1.locator("#description")).toHaveValue("Written in tab 2");
    await context.close();
  });

  test("one plan in two tabs: the same field keeps the later edit", async ({
    browser,
    request,
  }) => {
    // Policy until the conflict UI (F8) lands: the edit being saved wins a
    // clash on the same field, and nothing else in the plan is lost.
    const title = unique("E2E clash");
    const { api, ids } = await makePlans(request, title);
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    await signIn(tab1, "researcher");
    await openByLink(tab1, ids[0]);
    const tab2 = await context.newPage();
    await openByLink(tab2, ids[0]);

    await retype(tab1, "#title", `${title} from tab 1`);
    await saved(tab1);
    await retype(tab2, "#title", `${title} from tab 2`);
    await saved(tab2);

    const draft = await serverDraft(api, ids[0]);
    expect(draft.title).toBe(`${title} from tab 2`);
    expect(draft.description).toBe(`About ${title}`);
    await lookAgain(tab1);
    await expect(tab1.locator("#title")).toHaveValue(`${title} from tab 2`);
    await context.close();
  });

  test("a save to a plan archived in another tab is refused, and the edits are kept", async ({
    browser,
    request,
  }) => {
    const title = unique("E2E archived elsewhere");
    const { api, ids } = await makePlans(request, title);
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    await signIn(tab1, "researcher");
    await openByLink(tab1, ids[0]);
    const tab2 = await context.newPage();
    await openByLink(tab2, ids[0]);

    // Tab 1 archives the plan; tab 2 doesn't know yet and keeps typing.
    await tab1.getByRole("button", { name: "Cancel", exact: true }).click();
    await tab1.getByRole("dialog").getByRole("button", { name: "Archive draft" }).click();
    await expect(tab1).toHaveURL(/\/$/);
    await retype(tab2, "#title", `${title} typed after the archive`);

    // The backend refuses the save (409 plan_archived); tab 2 says so and
    // keeps what was typed.
    await expect(tab2.getByText("This plan is archived")).toBeVisible({ timeout: 15_000 });
    await expect(tab2.getByText("Unsaved changes in this tab are still kept")).toBeVisible();
    const refused = await api.get(`/dmps/${ids[0]}?include=draft`);
    expect(refused.archived_at).not.toBeNull();
    expect(refused.draft.title).toBe(title);

    // Unarchived (here through the API): tab 2's edits come back and save.
    await api.post(`/dmps/${ids[0]}/unarchive`);
    await lookAgain(tab2);
    await expect(tab2.locator("#title")).toHaveValue(`${title} typed after the archive`);
    await expect
      .poll(async () => (await serverDraft(api, ids[0])).title, { timeout: 15_000 })
      .toBe(`${title} typed after the archive`);
    await context.close();
  });
});
