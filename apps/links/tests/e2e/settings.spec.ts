import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";

const openSettings = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Settings" }).click();

test("a theme that was chosen is there from the first paint of the next page", async ({
  page,
}) => {
  const theme = await generated("The theme", fc.constantFrom("Light", "Dark"));
  await page.goto("/shikanime/", { waitUntil: "networkidle" });
  await openSettings(page);
  await page.getByText(theme, { exact: true }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", theme.toLowerCase());

  // Before React is there, which would hide that the page was wrong.
  await page.route("**/*", (route) =>
    route.request().resourceType() === "script"
      ? route.abort()
      : route.continue(),
  );
  await page.goto("/william.phetsinorath/");
  await expect(html).toHaveAttribute("data-theme", theme.toLowerCase());

  await page.unroute("**/*");
  await page.reload({ waitUntil: "networkidle" });
  await openSettings(page);
  await expect(page.getByRole("radio", { name: theme })).toBeChecked();
});

test("another language comes without loading the page again", async ({
  page,
}) => {
  await page.goto("/shikanime/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    document.body.setAttribute("data-same", "true");
  });
  await openSettings(page);
  await page.getByRole("link", { name: "日本語" }).click();
  await expect(page).toHaveURL("/ja/shikanime/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("checkbox", { name: "笑顔" })).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-same", "true");
  await expect(page.locator("#studio-settings")).toBeHidden();
});

test("a page works without its scripts", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/shikanime/");
  await expect(page.getByRole("link", { name: "Instagram" })).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole("link", { name: "Français" })).toBeVisible();
  await context.close();
});
