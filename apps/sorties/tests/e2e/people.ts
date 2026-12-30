import type { Browser, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../src/lib/scopes";
import { tokenBusy } from "./google";

export interface Person {
  name: string;
  email: string;
  page: Page;
}

/** Someone with an account, in a browser of their own. */
export async function person(
  browser: Browser,
  name: string,
  options?: Parameters<Browser["newContext"]>[0],
): Promise<Person> {
  const { baseURL = "" } = test.info().project.use;
  const context = await ownBrowser(browser, options);
  const page = await context.newPage();
  const email = `${randomUUID()}@example.com`;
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
  const scope = [FREE_BUSY_SCOPE, ...(canWrite ? [EVENTS_SCOPE] : [])].join(
    ",",
  );
  const id = randomUUID();
  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "sorties",
      "--local",
      "--command",
      `INSERT INTO account (id, account_id, provider_id, user_id, access_token, scope, created_at, updated_at)
       SELECT '${id}', '${id}', 'google', id, '${tokenBusy(hours)}', '${scope}', 0, 0 FROM user WHERE email = '${email}'`,
    ],
    { stdio: "pipe" },
  );
}

/** Saves the public page of someone. */
export async function savePage({ page }: Person, headline: string) {
  await page.goto("/profile");
  await whenAlive(page);
  await page.getByLabel("Headline").fill(headline);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
}

/**
 * Saves a page at a handle, which it returns. These people are not in Accounts,
 * so theirs is as those from before Accounts kept handles.
 */
export async function publish(
  someone: Person,
  headline = "Portraits",
): Promise<string> {
  await savePage(someone, headline);
  const handle = randomUUID().slice(0, 13);
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "sorties", "--local"],
      "--command",
      `UPDATE photographer_profile SET handle = '${handle}'
       WHERE user_id = (SELECT id FROM user WHERE email = '${someone.email}')`,
    ],
    { stdio: "pipe" },
  );
  return handle;
}

/** The part that is closed at first, by how its name begins. */
const MORE = /^More\b/;

/** Opens what a sortie keeps aside until it is needed. */
export async function openMore(page: Page) {
  const more = page.getByRole("main").getByRole("button", { name: MORE });
  await whenAlive(page);
  if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
}

/**
 * From the page behind the link to the page of the shoot. The first one stays
 * on screen until the other is there, so its link has to be gone: both pages
 * have a "More" to press.
 */
export async function openShoot(page: Page) {
  const open = page.getByRole("link", { name: "Open the shoot" });
  await open.click();
  await expect(open).toHaveCount(0);
}

/** The date `days` from now, as a sortie in Paris has it. */
export function dayFromNow(days: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(
    Date.now() + days * 24 * 60 * 60 * 1000,
  );
}

/**
 * A click before the page is alive does nothing, and gives no error. The first
 * page of a new development server takes its time: the app is compiled then.
 */
export async function whenAlive(page: Page) {
  await expect
    .poll(
      () =>
        page
          .evaluate(() =>
            [...document.querySelectorAll("button")].some((button) =>
              Object.keys(button).some((key) => key.startsWith("__reactProps")),
            ),
          )
          // The page was left, or a new server loads it again.
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
}

/** Where the page of a sortie is, for whoever has its link. */
export const SHARED = /\/s\/[0-9a-f]{24}$/;

/** Fills in the form as someone would, and returns the link to send around. */
export async function plan(
  { page }: Person,
  sortie: {
    kind: "Shoot" | "Outing";
    title: string;
    guests?: string;
    photographer?: Person;
  },
): Promise<string> {
  await page.goto("/new");
  await whenAlive(page);
  await page.getByRole("radio", { name: sortie.kind }).click();
  await page.getByLabel("Title").fill(sortie.title);
  if (sortie.guests) {
    await page
      .getByRole("combobox", { name: "Who to invite" })
      .fill(sortie.guests);
  }
  if (sortie.photographer) {
    await page
      .getByLabel("Photographer's email")
      .fill(sortie.photographer.email);
  }
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await page.waitForURL(SHARED);
  await expect(
    page.getByRole("heading", { level: 1, name: sortie.title }),
  ).toBeVisible();
  return page.url();
}

/** Makes an outing on the start page, and ends on its link. */
export async function makeQuickly(page: Page, title: string) {
  await page.goto("/");
  await whenAlive(page);
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
}
