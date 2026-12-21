import { expect, test, type Page } from "@playwright/test";
import { localeState } from "../playwright.config";
import { requireAccounts, signIn, unique } from "./support";
import { makePlans, openByLink, serverDraft } from "./plan-helpers";

/**
 * The plan's language is named by the browser, which carries fewer names than
 * Node does. In a real one: Thai mode offers the languages English mode does,
 * all named in Thai, and saves the code.
 */
const offered = (page: Page) =>
  page.locator("#language option:not([value=''])").evaluateAll((all) =>
    (all as HTMLOptionElement[]).map((o) => ({
      code: o.value,
      text: o.text,
    })),
  );

test.describe("the plan's language, in Thai", () => {
  test.use({ storageState: localeState("th") });
  test.beforeEach(() => requireAccounts("researcher"));

  test("is chosen by its Thai name and saved as its code", async ({
    page,
    browser,
    request,
  }) => {
    const { api, ids } = await makePlans(request, unique("E2E language"));
    await signIn(page, "researcher");
    await openByLink(page, ids[0]);
    const thai = await offered(page);
    expect(thai).toContainEqual({ code: "ja", text: "ญี่ปุ่น (ja)" });
    expect(
      thai.filter((o) => /[A-Za-z]/.test(o.text.replace(`(${o.code})`, ""))),
    ).toEqual([]);

    await page.locator("#language").selectOption({ label: "ญี่ปุ่น (ja)" });
    await expect
      .poll(async () => (await serverDraft(api, ids[0])).language, {
        timeout: 15_000,
      })
      .toBe("ja");

    const context = await browser.newContext({
      storageState: localeState("en"),
    });
    const other = await context.newPage();
    await signIn(other, "researcher");
    await openByLink(other, ids[0]);
    await expect(other.locator("#language")).toHaveValue("ja");
    const english = await offered(other);
    expect(english).toContainEqual({ code: "ja", text: "Japanese (ja)" });
    expect(thai.map((o) => o.code).sort()).toEqual(
      english.map((o) => o.code).sort(),
    );
    await context.close();
  });
});
