import { expect, test } from "@playwright/test";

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

test("the first page leads to the privacy notice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How Reiya handles your data" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy notice" }),
  ).toBeVisible();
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
