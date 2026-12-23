import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import draft from "./fixtures/complete-draft.json" with { type: "json" };
import { apiAs, goTo, requireAccounts, signIn, unique } from "./support";

const ON_ITS_WAY = /^(queued|sending|synced)$/;
const WORKER_AND_POLL_MS = 120_000;

const makePlan = async (request: APIRequestContext, title: string) => {
  const researcher = await apiAs(request, "researcher");
  const project = await researcher.post("/projects", {
    project_name: unique("E2E RDM project"),
    description: "Created by the end-to-end tests",
  });
  const plan = await researcher.post("/dmps", {
    project_id: project.project_id,
  });
  await researcher.put(`/dmps/${plan.dmp_id}/draft`, {
    draft_revision: plan.draft_revision ?? 0,
    draft: { ...draft, title },
  });
  return { researcher, id: plan.dmp_id as string };
};

const approvedPlan = async (request: APIRequestContext, title: string) => {
  const { researcher, id } = await makePlan(request, title);
  const { draft_revision } = await researcher.get(`/dmps/${id}?include=draft`);
  await researcher.post(`/dmps/${id}/submit`, { draft_revision });
  const committee = await apiAs(request, "committee");
  await committee.post(`/dmps/${id}/versions/1/approve`, {
    position: "Committee member",
  });
  return { researcher, id };
};

const panelOf = (page: Page) =>
  page.getByRole("region", { name: "Sending the plan to GakuNin RDM" });

const statusPage = (id: string) => `/dmp/${encodeURIComponent(id)}/status`;
const reviewPage = (id: string) => `/review/${encodeURIComponent(id)}`;

test.describe("GakuNin RDM sync", () => {
  test.beforeEach(() => requireAccounts("researcher", "committee"));

  test("a plan with no version in force has nothing to send", async ({
    page,
    request,
  }) => {
    const { id, researcher } = await makePlan(
      request,
      unique("E2E RDM draft plan"),
    );
    expect((await researcher.get(`/dmps/${id}/rdm`)).status).toBe("not_queued");

    await signIn(page, "researcher");
    await goTo(page, statusPage(id));

    const panel = panelOf(page);
    await expect(panel).toHaveAttribute("data-rdm-status", "not_queued");
    await expect(panel).toContainText("Nothing to send yet.");
    await expect(panel).not.toContainText("is in GakuNin RDM");
    await expect(panel.getByRole("button", { name: "Send again" })).toHaveCount(
      0,
    );
    await expect(panel.getByRole("link")).toHaveCount(0);
  });

  test("an approved plan is followed until it's in GakuNin RDM", async ({
    page,
    request,
  }) => {
    test.setTimeout(WORKER_AND_POLL_MS + 60_000);
    const { id, researcher } = await approvedPlan(
      request,
      unique("E2E RDM approved plan"),
    );

    await signIn(page, "researcher");
    await goTo(page, statusPage(id));

    const panel = panelOf(page);
    await expect(panel).toHaveAttribute("data-rdm-status", ON_ITS_WAY);
    const first = await panel.getAttribute("data-rdm-status");
    test.info().annotations.push({
      type: "first status on screen",
      description: first ?? "",
    });
    if (first !== "synced") {
      await expect(panel).toContainText(/(Waiting to send|Sending) version 1/);
      await expect(panel).not.toContainText("is in GakuNin RDM");
    }

    await expect(panel).toHaveAttribute("data-rdm-status", "synced", {
      timeout: WORKER_AND_POLL_MS,
    });
    await expect(panel).toContainText("Version 1 is in GakuNin RDM");
    await expect(panel.getByRole("button", { name: "Send again" })).toHaveCount(
      0,
    );

    const sync = await researcher.get(`/dmps/${id}/rdm`);
    expect(sync.status).toBe("synced");
    expect(sync.synced_version).toBe(1);
    expect(sync.rdm_url).toMatch(/^mock:\/\//);
    await expect(
      panel.getByRole("link", { name: "Open in GakuNin RDM" }),
    ).toHaveCount(0);
  });

  test("the committee sees where an approved plan is, on its review page", async ({
    page,
    request,
  }) => {
    test.setTimeout(WORKER_AND_POLL_MS + 60_000);
    const { id } = await approvedPlan(request, unique("E2E RDM reviewed plan"));

    await signIn(page, "committee");
    await goTo(page, reviewPage(id));
    await expect(page.getByText("Sequence reads").first()).toBeVisible();

    const panel = panelOf(page);
    await expect(panel).toHaveAttribute("data-rdm-status", ON_ITS_WAY);
    await expect(panel).toHaveAttribute("data-rdm-status", "synced", {
      timeout: WORKER_AND_POLL_MS,
    });
    await expect(panel).toContainText("Version 1 is in GakuNin RDM");
  });
});
