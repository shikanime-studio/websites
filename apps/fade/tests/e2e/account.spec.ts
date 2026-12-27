import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder, photo } from "./folder";

/** Signing in with a studio account, which the test answers for. */

const camera = fixture("_DSC0385.JPG");
const user = {
  id: "1",
  name: "Aiko Tanaka",
  email: "aiko@example.com",
  image: null,
};

const signIn = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: "Sign in" });

test.beforeEach(() => {
  test.setTimeout(90_000);
});

test("someone signs in, is named, and signs out", async ({ page }) => {
  let isSignedIn = false;
  await page.route("**/api/studio/session", (route) =>
    route.fulfill({ json: { user: isSignedIn ? user : null } }),
  );
  await page.route("**/api/studio/login", (route) => {
    isSignedIn = true;
    return route.fulfill({ status: 302, headers: { location: "/" } });
  });
  await page.route("**/api/studio/logout", (route) => {
    expect(route.request().method()).toBe("POST");
    isSignedIn = false;
    return route.fulfill({ status: 204 });
  });

  await openFolder(page, [camera]);
  await signIn(page).click();

  // The folder is still open when they come back.
  await expect(photo(page, camera.name)).toBeVisible({ timeout: 20_000 });
  await expect(signIn(page)).toHaveCount(0);
  await page.getByRole("button", { name: user.name }).click();
  await expect(page.getByRole("menu").getByText(user.email)).toBeVisible();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signIn(page)).toBeVisible({ timeout: 20_000 });
  await expect(photo(page, camera.name)).toBeVisible({ timeout: 20_000 });
});

test("Fade works when nobody can say who is signed in", async ({ page }) => {
  await page.route("**/api/studio/session", (route) =>
    route.fulfill({ status: 500, body: "No" }),
  );
  await openFolder(page, [camera]);
  await expect(signIn(page)).toBeVisible();
});
