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

/** Makes a sortie on the start page, and ends on its link. */
export async function makeQuickly(
  page: Page,
  title: string,
  kind: "Shoot" | "Outing" = "Outing",
  asks?: string,
) {
  await page.goto(
    kind === "Shoot" ? `/?kind=shoot${asks ? `&for=${asks}` : ""}` : "/",
  );
  await whenAlive(page);
  if (kind === "Shoot") await expect(page).toHaveURL("/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(SHARED);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
}

const dayBefore = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60_000).toISOString().slice(0, 10);

/** Puts in the database what no page can. */
function write(statement: string) {
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "sorties", "--local"],
      ...["--command", statement],
    ],
    { stdio: "pipe" },
  );
}

/** The day is over: nobody can choose a date that has passed. */
export function letItPass(title: string) {
  write(
    `update sortie set starts_local = '${dayBefore(2)}T14:30' where title = '${title}'`,
  );
}

/** A photo and a project, from when a sortie could keep files itself. */
export function keepFromBefore(title: string, project: string) {
  const sortie = `from sortie where title = '${title}'`;
  write(
    `insert into sortie_photo (id, sortie_id, object_key, content_type, size_bytes, uploaded_by, created_at) select '${randomUUID()}', id, 'gone', 'image/webp', 1, led_by, 1 ${sortie}`,
  );
  write(
    `insert into sortie_project (sortie_id, project_id, created_by, created_at) select id, '${project}', led_by, 1 ${sortie}`,
  );
}

/** Opens what is in the menu of the planner, by its name. */
export async function openOption(page: Page, name: string) {
  await page.getByRole("button", { name: "Options for the date" }).click();
  await page.getByRole("menuitem", { name }).click();
}

/** The hours that everyone whose calendar was read is free in. */
export const freeSlots = (page: Page, people: number) =>
  page.getByRole("button", {
    name: new RegExp(`, ${String(people)} of ${String(people)} free$`),
  });

/** Types a date instead of pressing it, which can be at any minute. */
export async function setOwnDate(page: Page, day: string, time: string) {
  const name = "Day and time";
  await openOption(page, "Type a day and a time");
  await page.getByRole("combobox", { name, exact: true }).fill(day);
  await page.keyboard.press("Tab");
  await page.getByRole("textbox", { name: `${name} time` }).fill(time);
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Set this time" }).click();
  await expect(page.getByText("Date set").first()).toBeVisible();
}

/** Makes a sortie as someone would, and returns the link to send around. */
export async function plan(
  { page }: Person,
  sortie: {
    kind: "Shoot" | "Outing";
    title: string;
    guests?: string;
    /** The handle of who is asked to take the photos. */
    asks?: string;
  },
): Promise<string> {
  await makeQuickly(page, sortie.title, sortie.kind, sortie.asks);
  if (sortie.guests) {
    await page.getByRole("button", { name: "Invite people" }).click();
    await page
      .getByRole("combobox", { name: "Who to invite" })
      .fill(sortie.guests);
    await page.getByRole("button", { name: "Save the guests" }).click();
    await expect(page.getByText(sortie.guests)).toBeVisible();
  }
  if (sortie.asks) {
    await expect(page.getByText("Requested").first()).toBeVisible();
  }
  return page.url();
}
