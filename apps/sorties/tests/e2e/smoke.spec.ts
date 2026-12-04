import { expect, test } from "@playwright/test";

/**
 * The first thing anyone sees. If the studio sign-in is gone or a Google
 * sign-in has crept back in, the identity story has regressed.
 */
test("the landing page sells the studio sign-in, not a Google one", async ({
  page,
}) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Sorties/);
  await expect(
    page.getByRole("heading", { level: 1, name: /everyone is free/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Shikanime Studio" }),
  ).toBeVisible();
  await expect(page.getByText("Sign in with Google")).toHaveCount(0);
});

test("the composer asks four questions and nothing more", async ({ page }) => {
  await page.goto("/new");

  await expect(page.getByLabel("What is it?")).toBeVisible();
  await expect(page.getByLabel("Where?")).toBeVisible();
  await expect(page.getByLabel("Who?")).toBeVisible();
  // Duration is a choice, not a field.
  await expect(page.getByRole("button", { name: "2h", exact: true })).toBeVisible();

  // The click budget is the product: count the inputs a person must fill.
  const fields = await page.locator("input:visible, textarea:visible").count();
  expect(fields).toBeLessThanOrEqual(6);
});

test("an unknown share link renders the 404 page server-side", async ({
  page,
  request,
}) => {
  const token = "0".repeat(32);
  const html = await (await request.get(`/s/${token}`)).text();

  // Rendered by the server, not painted after a client bail-out.
  expect(html).toContain("This link goes nowhere");

  await page.goto(`/s/${token}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "This link goes nowhere." }),
  ).toBeVisible();
});

test("the places proxy answers without a Maps key", async ({ request }) => {
  const response = await request.get("/api/places?q=Centre%20Pompidou");

  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    places?: Array<{ label: string; lat: number | null }>;
  };
  expect(body.places?.length ?? 0).toBeGreaterThan(0);
  expect(body.places?.[0]?.label).toBeTruthy();
});
