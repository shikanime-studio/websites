import type { Browser, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../src/lib/scopes";
import { tokenBusy } from "./google";

export interface Person {
  name: string;
  email: string;
  page: Page;
}

/** Someone with an account, in a browser of their own. */
export async function person(browser: Browser, name: string): Promise<Person> {
  const { baseURL = "" } = test.info().project.use;
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `${name.toLowerCase()}-${randomUUID()}@example.com`;
  // The Accounts Center is another site. In development only, an account can
  // be made with a password instead.
  const answer = await context.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: { name, email, password: "a-password-for-tests" },
  });
  expect(answer.status()).toBe(200);
  return { name, email, page };
}

/** Links a Google Calendar that is busy at these hours, in UTC, every day. */
export function linkCalendar(
  { email }: Person,
  hours: string,
  { canWrite = false } = {},
) {
  const scope = [FREE_BUSY_SCOPE, ...(canWrite ? [EVENTS_SCOPE] : [])].join(",");
  const id = randomUUID();
  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "hikari",
      "--local",
      "--command",
      `INSERT INTO account (id, account_id, provider_id, user_id, access_token, scope, created_at, updated_at)
       SELECT '${id}', '${id}', 'google', id, '${tokenBusy(hours)}', '${scope}', 0, 0 FROM user WHERE email = '${email}'`,
    ],
    { stdio: "pipe" },
  );
}

/** The date `days` from now, as a sortie in Paris has it. */
export function dayFromNow(days: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(
    Date.now() + days * 24 * 60 * 60 * 1000,
  );
}

/** A click before the page is alive does nothing, and gives no error. */
export async function whenAlive(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll("button")].some((button) =>
          Object.keys(button).some((key) => key.startsWith("__reactProps")),
        ),
      ),
    )
    .toBe(true);
}

const SHARED = /\/s\/[0-9a-f]{24}$/;

/** Makes an outing on the start page, and ends on its link. */
export async function makeQuickly(page: Page, title: string) {
  await page.goto("/");
  await whenAlive(page);
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
}
