import { fileURLToPath } from "node:url";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import draft from "./fixtures/complete-draft.json" with { type: "json" };
import { apiAs, goTo, requireAccounts, signIn, unique } from "./support";
import { localeState } from "../playwright.config";

// The checklist's options are found by their Thai text.
test.use({ storageState: localeState("th") });

/**
 * The DCC checklist page. The plan is written through the API first (no AI
 * is involved). The backend has no DCC endpoints yet, so the page keeps
 * answers in localStorage, which the reload test relies on.
 */
const preparePlan = async (request: APIRequestContext, title: string) => {
  const api = await apiAs(request, "researcher");
  const project = await api.post("/projects", {
    project_name: unique("E2E project"),
    description: "Created by the end-to-end tests",
  });
  const plan = await api.post("/dmps", { project_id: project.project_id });
  await api.put(`/dmps/${plan.dmp_id}/draft`, {
    draft_revision: plan.draft_revision ?? 0,
    draft: { ...draft, title },
  });
};

const openChecklist = async (page: Page, title: string) => {
  await signIn(page, "researcher");
  await goTo(page, "/dmps");
  await page.getByText(title).first().click();
  await goTo(page, "/dmp/dcc");
  await expect(
    page.getByRole("heading", { name: "เช็คตาม DCC Checklist v4" }),
  ).toBeVisible();
};

const card = (page: Page, id: string) =>
  page.locator(`section[aria-labelledby="dcc-${id}"]`);

const openSection = (page: Page, n: number) =>
  page.getByRole("tab", { name: new RegExp(`${n}\\.`) }).click();

/** Moves to the editor's dataset tab (client-side) and returns the access select. */
const accessInEditor = async (page: Page) => {
  await page.evaluate(() => {
    history.pushState({}, "", "/dmp/create?section=dataset");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page).toHaveURL(/\/dmp\/create\?section=dataset/);
  return page.locator("#access-ds-1");
};

test.describe("DCC checklist", () => {
  test.beforeEach(() => requireAccounts("researcher"));

  test("answers a checklist item that writes to the plan", async ({
    page,
    request,
  }) => {
    const title = unique("E2E dcc write");
    await preparePlan(request, title);
    await openChecklist(page, title);

    await openSection(page, 7);
    const item = card(page, "7.1");
    await item.getByRole("radio", { name: /ทุกคนเข้าถึงได้โดยเสรี/ }).click();
    // The draft says "shared", so the change needs confirming.
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "เปลี่ยน", exact: true })
      .click();
    await expect(item.getByText("ตอบแล้ว", { exact: true })).toBeVisible();

    await expect(await accessInEditor(page)).toHaveValue("open");
  });

  test("keeps answers after a reload", async ({ page, request }) => {
    const title = unique("E2E dcc reload");
    await preparePlan(request, title);
    await openChecklist(page, title);

    await expect(
      page.getByText(/^คำตอบเก็บไว้ในเครื่องนี้เท่านั้น/),
    ).toBeVisible();
    const item = card(page, "1.3");
    await item.getByRole("radio").first().click();
    await expect(item.getByText("ตอบแล้ว", { exact: true })).toBeVisible();
    const counter = page.getByText(/^ตอบแล้ว \d+\/\d+$/);
    await expect(counter).toHaveText(/^ตอบแล้ว 1\//);

    await page.reload();
    await expect(counter).toHaveText(/^ตอบแล้ว 1\//);
    await expect(
      card(page, "1.3").getByRole("radio", { checked: true }),
    ).toHaveCount(1);
  });

  // The entry path from spec §9: analyzing a proposal lands on the checklist.
  // It needs a real AI model (a mock's canned answer isn't a draft, so no plan
  // is created) and spends tokens, so it only runs with E2E_WITH_AI=1. Embedding
  // the proposal takes about a minute.
  test("analyzing a proposal opens the checklist", async ({ page, request }) => {
    test.skip(
      process.env.E2E_WITH_AI !== "1",
      "Set E2E_WITH_AI=1 to run this test (it calls the AI; see e2e/README.md)",
    );
    test.setTimeout(240_000);
    const api = await apiAs(request, "researcher");
    const project = await api.post("/projects", {
      project_name: unique("E2E dcc upload"),
      description: "Created by the end-to-end tests",
    });
    await signIn(page, "researcher");
    await goTo(page, "/upload");

    await page.locator("#upload-project").selectOption(project.project_id);
    await page
      .locator("input[type=file]")
      .setInputFiles(fileURLToPath(new URL("./fixtures/proposal.docx", import.meta.url)));
    await page.getByRole("button", { name: /Analyze & generate DMP/ }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Analyze & generate", exact: true })
      .click();

    await expect(page).toHaveURL(/\/dmp\/dcc$/, { timeout: 200_000 });
    await expect(
      page.getByRole("heading", { name: "เช็คตาม DCC Checklist v4" }),
    ).toBeVisible();
  });

  test("skipping leaves the plan untouched", async ({ page, request }) => {
    const title = unique("E2E dcc skip");
    await preparePlan(request, title);
    await openChecklist(page, title);

    await openSection(page, 7);
    const item = card(page, "7.1");
    await item.getByRole("button", { name: "ยังไม่แน่ใจ ข้ามไปก่อน" }).click();
    await expect(item.getByText("ข้ามไปก่อน", { exact: true })).toBeVisible();
    await expect(item.getByText(/แผนร่างยังตั้งไว้เป็น/).first()).toBeVisible();

    await expect(await accessInEditor(page)).toHaveValue("shared");
  });
});
