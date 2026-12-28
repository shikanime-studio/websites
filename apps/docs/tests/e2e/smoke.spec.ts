import { expect, test } from "@playwright/test";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";

const SECTIONS = [
  { label: "Start", heading: "Shikanime Studio docs" },
  { label: "Products", heading: "Products" },
  { label: "Infrastructure", heading: "Infrastructure" },
  { label: "Services", heading: "Services" },
  { label: "Contributing", heading: "Making a change" },
];

test("the docs home renders", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Shikanime Studio Docs/);
});

for (const { label, heading } of SECTIONS) {
  test(`the ${label} section opens from the navigation bar`, async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: label, exact: true })
      .click();

    await expect(
      page.getByRole("heading", { level: 1, name: heading, exact: true }),
    ).toBeVisible();
  });
}

test("the system map draws its diagram", async ({ page }) => {
  await page.goto("/platform/system-map");

  await expect(
    page.locator(".docusaurus-mermaid-container svg").first(),
  ).toBeVisible();
});

const places = [studioSite, ...studioApps].map(({ href }) => href);

test("the navigation bar leads to every app", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });
  await menu.getByRole("button", { name: "Studio apps" }).click();
  for (const href of places) {
    await expect(menu.locator(`a[href^="${href}"]`).first()).toBeVisible();
  }
});

test("the menu of a phone leads to every app", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation bar" }).click();
  const menu = page.locator(".navbar-sidebar");
  await menu.getByRole("button", { name: "Back to main menu" }).click();
  await menu.getByRole("button", { name: "Studio apps" }).click();
  for (const href of places) {
    await expect(menu.locator(`a[href^="${href}"]`).first()).toBeVisible();
  }
});
