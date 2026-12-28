import { expect, test } from "@playwright/test";
import { legalAddress } from "@shikanime-studio/design/legal";

test("the gallery shell renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Reiya/);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("unknown routes show the not-found view", async ({ page }) => {
  await page.goto("/definitely-not-a-page");

  await expect(page.getByText(/not found/i).first()).toBeVisible();
});

test("the first page and the old address lead to the studio's privacy page", async ({
  page,
  request,
}) => {
  const address = legalAddress("privacy", "en");
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "How Reiya handles your data" }),
  ).toHaveAttribute("href", address);
  const old = await request.get("/privacy-notices", { maxRedirects: 0 });
  expect(old.status()).toBe(302);
  const { location } = old.headers();
  expect(location).toBe(address);
});

test("the header offers one studio sign-in", async ({ page }) => {
  await page.goto("/");

  const header = page.locator("header");
  await expect(header.getByRole("button", { name: /sign in/i })).toHaveCount(1);
  await expect(header.getByRole("search").getByRole("textbox")).toBeVisible();
  // No Google button: the Accounts Center owns every factor.
  await expect(header.getByRole("button", { name: /google/i })).toHaveCount(0);
});

test("search carries the query into explore", async ({ page }) => {
  await page.goto("/");
  const field = page.getByRole("search").getByRole("textbox");
  await field.fill("silk");
  await field.press("Enter");

  await expect(page).toHaveURL(/\/explore\?q=silk/);
  await expect(
    page.getByRole("heading", { name: /results for/i }),
  ).toBeVisible();
});

test("an item opens in a window, and Escape puts it away", async ({ page }) => {
  await page.goto("/explore");
  await expect(
    page.getByRole("tab", { name: "Merch Findings" }),
  ).toHaveAttribute("aria-selected", "true");

  const item = page
    .getByRole("tabpanel")
    .getByRole("heading")
    .getByRole("link")
    .first();
  const title = (await item.textContent()) ?? "";
  await item.click();

  const window = page.getByRole("dialog", { name: title });
  await expect(
    window.getByRole("button", { name: "Request this style" }),
  ).toBeVisible();
  await expect(window.getByRole("button", { name: "Close" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
});
