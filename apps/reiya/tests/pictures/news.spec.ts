import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";

/** Every picture of the news of Reiya, each taken from Reiya itself. */

const News = new URL("../../whats-new/", import.meta.url);

test("a convention", async ({ page }) => {
  await page.goto("/explore");
  await page.locator('main a[href^="/events/"]').first().click();
  await expect(page.locator("dl").first().getByText("Where")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "convention");
});
