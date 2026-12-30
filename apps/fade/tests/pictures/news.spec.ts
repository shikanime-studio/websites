import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { openInNavbar } from "@shikanime-studio/config/settings-page";

/** The pictures of the news that every app tells, taken from Fade. */

const News = new URL(
  "../../../../packages/foundation/src/whats-new/",
  import.meta.url,
);
const Wide = { width: 960, height: 600 };
/** Has the header of a phone, in the shape that the news give a picture. */
const Small = { width: 640, height: 400 };

/** Opens the list behind the name of the app, once the page answers. */
async function openApps(page: Page) {
  await expect(async () => {
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Fade: change app" })
      .click({ timeout: 2000 });
    await expect(page.locator("#studio-apps")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.mouse.move(0, 0);
}

test("the theme and the language on a phone", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await page.waitForLoadState("networkidle");
  await openInNavbar(page, "theme");
  await shoot(News, page, "look");
});

test("the guide and the news, apart from the apps", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await openApps(page);
  await shoot(News, page, "apps");
});

test("the settings", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/settings");
  await expect(
    page
      .getByRole("navigation", { name: "Settings" })
      .getByRole("link")
      .first(),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "settings");
});

test("the arrow of what leaves the app", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/settings?section=notifications");
  const leaving = page.getByRole("link", { name: "Choose in Accounts" });
  await expect(leaving.first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await leaving.last().scrollIntoViewIfNeeded();
  await leaving.first().hover();
  await expect(page.getByText("Opens Accounts").first()).toBeVisible();
  await shoot(News, page, "leaving");
});
