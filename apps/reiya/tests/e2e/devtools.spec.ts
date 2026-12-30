import type { Page } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

const devtools = (page: Page) =>
  page.getByRole("button", { name: "Open TanStack Devtools" });

test("a browser test has no devtools over the page", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(devtools(page)).toHaveCount(0);
});

for (const [name, { viewport }] of [
  ["a computer", devices["Desktop Chrome"]],
  ["a phone", devices["Pixel 7"]],
] as const) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport });

    test("a developer opens the devtools of each library", async ({ page }) => {
      // As in a browser that no test drives.
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "webdriver", { get: () => false });
      });
      await page.goto("/");
      await devtools(page).click();
      await expect(page.getByText("TanStack Router v1")).toBeVisible();
      await page.getByText("Shortcuts", { exact: true }).click();
      await expect(page.getByText("TanStack Hotkeys")).toBeVisible();
    });
  });
}
