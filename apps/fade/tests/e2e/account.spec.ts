import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { answerForAccounts } from "../testings/accounts";
import { enter, fixture, openFolder, photo } from "../testings/folder";

/** Signing in with a studio account. The test answers as Accounts. */

const camera = fixture("_DSC0385.JPG");

const signInKey = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Sign in" });

const anyone = fc.record({
  sub: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc.emailAddress({ size: "small" }),
  email_verified: fc.constant(true),
});

test("someone signs in, is named, and signs out", async ({ page }) => {
  const [person] = await fc.sample(anyone, { numRuns: 1 });
  const accounts = await answerForAccounts(person!);
  const answer = page.waitForResponse("**/api/auth/callback/accounts?**");
  try {
    await openFolder(page, [camera]);
    await signInKey(page).click();
    // The folder is still open when they come back.
    // Only their photo is in the header. The name is in the menu behind it.
    const account = page.getByRole("button", { name: person!.name });
    await expect(account).toBeVisible();
    await expect(
      page
        .getByRole("banner")
        .getByText(person!.name, { exact: true })
        .filter({ visible: true }),
    ).toHaveCount(0);
    await account.click();
    await expect(photo(page, camera.name)).toBeVisible();
    await expect(page.getByRole("menu").getByText(person!.email)).toBeVisible();

    await page.getByRole("menuitem", { name: "Sign out" }).click();
    // As in every app, that leads to the first page. The photos are all there.
    await expect(page).toHaveURL("/");
    await expect(signInKey(page)).toBeVisible();
    await enter(page, "Color");
    await expect(photo(page, camera.name)).toBeVisible();

    // What Accounts answered works once.
    await page.goto((await answer).url());
    await expect(page).toHaveURL(/\/sign-in-failed\?error=/);
  } finally {
    accounts.close();
  }
});

test("Fade works when nobody can say who is signed in", async ({ page }) => {
  await page.route("**/api/auth/get-session", (route) =>
    route.fulfill({ status: 500, body: "No" }),
  );
  await openFolder(page, [camera]);
  await expect(signInKey(page)).toBeVisible();
});
