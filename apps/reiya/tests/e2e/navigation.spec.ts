import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { openSettings } from "@shikanime-studio/config/settings-page";

test.use({ viewport: { width: 390, height: 844 } });

const mark = (page: Page) =>
  page.evaluate(() => {
    Object.assign(window, { isSame: true });
  });
const isSame = (page: Page) =>
  page.evaluate(() => (window as unknown as { isSame?: boolean }).isSame);

test("a character closes on the way back, and stays open on a refresh", async ({
  page,
}) => {
  await page.goto("/explore?type=characters");
  const item = page
    .getByRole("tabpanel")
    .getByRole("heading")
    .getByRole("link")
    .first();
  await item.waitFor();
  await page.waitForLoadState("networkidle");
  await item.scrollIntoViewIfNeeded();
  await item.click();
  const window = page.getByRole("dialog");
  await expect(window).toBeVisible();
  await expect(page).toHaveURL(/\/explore\?type=characters&open=/);

  await page.reload();
  await expect(window).toBeVisible();

  await page.goBack();
  await expect(window).toHaveCount(0);
  await expect(page).toHaveURL("/explore?type=characters");

  // An address that was sent to someone has no page behind it to go back to.
  await page.goForward();
  await expect(window).toBeVisible();
  const address = page.url();
  const other = await page.context().newPage();
  await other.goto(address);
  await other.waitForLoadState("networkidle");
  await other.getByRole("button", { name: "Close" }).click();
  await expect(other).toHaveURL("/explore?type=characters");
  await expect(other.getByRole("dialog")).toHaveCount(0);
});

test("the open tab is still open after a refresh", async ({ page }) => {
  await page.goto("/following");
  await page.waitForLoadState("networkidle");
  await page.getByRole("tab", { name: "Artists" }).click();
  await expect(page).toHaveURL("/following?tab=artists");
  await page.reload();
  await expect(page.getByRole("tab", { name: "Artists" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("the search stays in its field, and links never reload the app", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/explore?q=silk");
  const field = page.getByRole("search").getByRole("textbox");
  await expect(field).toHaveValue("silk");
  await page.waitForLoadState("networkidle");
  await mark(page);
  await page.getByRole("link", { name: "Clear search" }).click();
  await expect(field).toHaveValue("");
  await page.getByRole("banner").locator('a[href="/"]').first().click();
  await openSettings(page);
  await expect(page).toHaveURL("/settings");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goBack();
  await expect(page).toHaveURL("/explore");
  expect(await isSame(page)).toBe(true);
});

for (const name of ["Reiya", "Home"]) {
  test(`${name} leads to the first page, without loading it again`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    await mark(page);
    await page
      .getByRole("banner")
      .getByRole("link", { name, exact: true })
      .click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("h1")).toContainText("Find merch and artists");
    expect(await isSame(page)).toBe(true);
  });
}
