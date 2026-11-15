import { expect, test } from "@playwright/test";
import { apiAs, requireAccounts, signIn, unique } from "./support";

test.describe("upload page", () => {
  test.beforeEach(() => requireAccounts("researcher"));

  // Opened by URL or after a refresh, the page renders before the projects
  // arrive. It used to keep an empty project then, with the select showing
  // one anyway and both buttons disabled.
  test("a direct load still lets you analyze or start by hand", async ({
    page,
    request,
  }) => {
    const api = await apiAs(request, "researcher");
    await api.post("/projects", {
      project_name: unique("E2E upload project"),
      description: "Created by the end-to-end tests",
    });
    await signIn(page, "researcher");

    await page.goto("/upload");
    await page.locator("input[type=file]").setInputFiles({
      name: "proposal.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.from("PK placeholder"),
    });

    // Checked, not clicked: analyzing would spend AI tokens.
    await expect(
      page.getByRole("button", { name: /Analyze & generate DMP/ }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: /Skip AI and fill it in myself/ }),
    ).toBeEnabled();
  });
});
