import { test } from "@playwright/test";
import {
  expectFitForPhone,
  phone,
  testOnPhones,
} from "@shikanime-studio/config/phone-page";
import { signIn } from "../testings/sign-in";
import { leaveGoogleOut } from "../testings/without-google";

/** The account on a phone, before and after signing in. */

test.use(phone(320));

test.beforeEach(({ context }) => leaveGoogleOut(context));

testOnPhones(["/", "/login", "/preferences", "/legal/privacy", "/whats-new"]);

test("the pages of the account fit the narrowest phone", async ({ page }) => {
  await signIn(page);
  for (const part of ["", "/profile", "/security"]) {
    await page.goto(`/settings${part}`);
    await expectFitForPhone(page);
  }
});
