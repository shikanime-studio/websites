import { expect, test } from "@playwright/test";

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
