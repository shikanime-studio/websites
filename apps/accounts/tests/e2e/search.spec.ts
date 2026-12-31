import { expect, test } from "@playwright/test";
import {
  expectPointed,
  goTo,
  lookFor,
  testStudioSearch,
} from "@shikanime-studio/config/studio-search";
import { signIn } from "../testings/sign-in";

testStudioSearch("/guide");

test("a part of the account is found by its name", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings");
  await lookFor(page, "signed in");
  const security = page.locator('a[href="/settings/security"]');
  await expectPointed(page, security.first(), "marked");
  await goTo(page, "signed in", "Where you're signed in");
  await expect(page).toHaveURL("/settings/security");
});
