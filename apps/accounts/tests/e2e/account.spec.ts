import { expect } from "@playwright/test";
import { NAME, signIn } from "./people";
import { test } from "./without-google";

test("a signed-in user lands in the account center", async ({ page }) => {
  const { email } = await signIn(page);
  await page.goto("/settings");

  await expect(
    page.getByText("Accounts Center", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByText(email).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Profiles and personal details" }),
  ).toBeVisible();
});

test("the display name can be changed and persists", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/profile");

  const field = page.getByLabel("Display name");
  // Wait for hydration: filling before React takes over leaves the state stale.
  await expect(field).toHaveValue(NAME);
  const next = `Playwright ${Date.now()}`;
  await field.fill(next);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue(next);
});

test("a name being typed survives another page and a refresh", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/settings/profile");
  const field = page.getByLabel("Display name");
  await expect(field).toHaveValue(NAME);
  await field.fill("Half a na");

  await page.getByRole("link", { name: "Security", exact: true }).click();
  await expect(page.getByText("This device")).toBeVisible();
  await page.goBack();
  await expect(field).toHaveValue("Half a na");
  await page.reload();
  await expect(field).toHaveValue("Half a na");

  // Saved, the header has it too.
  await field.fill("A whole name");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await expect(field).toHaveValue("A whole name");
  await expect(
    page.getByRole("banner").getByRole("img", { name: "A whole name" }),
  ).toBeVisible();
});

test("signing in starts without loading the app again", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    Object.assign(window, { isSame: true });
  });
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { isSame?: boolean }).isSame,
    ),
  ).toBe(true);
});

test("the security page lists the current device", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/security");

  await expect(
    page.getByRole("heading", { name: "Password and security" }),
  ).toBeVisible();
  await expect(page.getByText("Where you're signed in")).toBeVisible();
  await expect(page.getByText("This device")).toBeVisible();
});

test("signing out protects the account center again", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings", { waitUntil: "networkidle" });
  await page.getByRole("banner").getByRole("button", { name: NAME }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL("/");
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login$/);
});

for (const [device, size] of [
  ["a computer", { width: 1280, height: 800 }],
  ["a phone", { width: 390, height: 844 }],
] as const) {
  test(`on ${device}, it is found the way it is in the other apps`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await signIn(page);
    await page.goto("/settings", { waitUntil: "networkidle" });
    const link = (name: string) =>
      page.getByRole("link", { name, exact: true });
    const way = page.getByRole("navigation", { name: "Where this page is" });
    await expect(link("Profile")).toHaveAttribute("aria-current", "page");
    await expect(way).toHaveCount(0);

    await link("Edit profile").click();
    await expect(page).toHaveURL("/settings/profile");
    await expect(way.getByRole("listitem")).toHaveText([
      "Profile",
      "Personal details",
    ]);
    // It stays in reach at the end of the page.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await way.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL("/settings");

    await link("Security").click();
    await expect(page.getByText("This device")).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: NAME }).click();
    await page.getByRole("menuitem", { name: NAME }).click();
    await expect(page).toHaveURL("/settings");
  });
}
