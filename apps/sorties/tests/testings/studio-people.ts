import type { Browser, Locator, Page } from "@playwright/test";
import type { Person } from "./people";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { changeRows } from "@shikanime-studio/config/local-database";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { whenAlive } from "@shikanime-studio/config/when-alive";
import { developmentSite } from "@shikanime-studio/design/ports";

const accounts = developmentSite("accounts");

/**
 * Someone with a studio account, in a browser of their own, who then signs in
 * to Sorties as people do. Google is left out: the account has a password, and
 * its address is taken as checked.
 */
export async function studioPerson(
  browser: Browser,
  name: string,
  options: Parameters<Browser["newContext"]>[0] = {},
  email = `${randomUUID()}@example.com`,
): Promise<Person> {
  const context = await ownBrowser(browser, options);
  // The tests are not to depend on Google, nor to ask it anything.
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  const answer = await context.request.post(
    `${accounts}/api/auth/sign-up/email`,
    {
      headers: { origin: accounts },
      data: { name, email, password: "a-password-for-tests" },
    },
  );
  expect(answer.status(), await answer.text()).toBe(200);
  await changeRows(
    "accounts",
    `update user set email_verified = 1 where email = '${email}'`,
  );

  const page = await context.newPage();
  await page.goto("/");
  await whenAlive(page);
  await page
    .getByRole("button", { name: "Continue with Shikanime Studio" })
    .click();
  await allow(page);
  await expect(page).toHaveURL("/");
  return { name, email, page };
}

/** Says yes to what Accounts asks for an app. */
export async function allow(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Allow access?" }),
  ).toBeVisible({ timeout: 30_000 });
  await whenAlive(page);
  await page.getByRole("button", { name: "Allow", exact: true }).click();
}

/** Presses what opens a window of Sorties, and says yes there. It closes. */
export async function allowInWindow(button: Locator) {
  const asking = button.page().waitForEvent("popup");
  await button.click();
  const asked = await asking;
  const closed = asked.waitForEvent("close", { timeout: 60_000 });
  await allow(asked);
  await closed;
}

/** Turns on being found by their name, in Accounts. */
export async function agreeToBeFound(page: Page) {
  await page.goto(`${accounts}/settings/profile`);
  await whenAlive(page);
  const choice = page.getByRole("switch", {
    name: "Let people find me by my name",
  });
  await choice.click();
  await expect(choice).toBeChecked();
  await page.reload();
  await expect(choice).toBeChecked();
}

/** Makes the tokens that Sorties holds old, so that it has to ask for new ones. */
export const expireTokens = () =>
  changeRows(
    "sorties",
    "update account set access_token_expires_at = 0 where provider_id = 'accounts-transfert'",
  );
