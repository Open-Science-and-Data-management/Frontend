import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { apiAs, planUrl, unique } from "./support";

/** Helpers for specs that work on plans in the editor across tabs. */

export type Api = Awaited<ReturnType<typeof apiAs>>;

export const makePlans = async (request: APIRequestContext, ...titles: string[]) => {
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
export const serverDraft = async (api: Api, id: string) =>
  (await api.get(`/dmps/${id}?include=draft`)).draft as {
    title?: string;
    description?: string;
    language?: string;
    begin_date?: string;
    end_date?: string;
  };

export const editorOf = (id: string) => `/dmp/${encodeURIComponent(id)}/edit`;

/** Opens a plan's editor with a full page load, as a link or bookmark would. */
export const openByLink = async (page: Page, id: string) => {
  await page.goto(editorOf(id));
  await expect(page).toHaveURL(planUrl("edit"));
  await expect(page.locator("#title")).toBeVisible();
};

/** Types into a field the way a person does, replacing what's there. */
export const retype = async (page: Page, selector: string, value: string) => {
  const field = page.locator(selector);
  await field.click();
  await field.fill(value);
};

/** Waits until the editor says everything is saved. */
export const saved = (page: Page) =>
  expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 15_000,
  });

/** Tells the page it's been looked at again, as switching back to it does. */
export const lookAgain = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

