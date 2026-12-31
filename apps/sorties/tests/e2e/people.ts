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
export async function makeQuickly(page: Page, title: string) {
  await page.goto("/");
  await whenAlive(page);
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

const ID = /"id": "([^"]+)"/;

/** What its address was before every page of one was behind its link. */
export function idOfSortie(title: string): string {
  const answer = execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "sorties", "--local", "--json"],
      ...["--command", `select id from sortie where title = '${title}'`],
    ],
    { encoding: "utf8", stdio: "pipe" },
  );
  return ID.exec(answer)?.[1] ?? "";
}

/** The day is over: nobody can choose a date that has passed. */
export function letItPass(title: string) {
  write(
    `update sortie set starts_local = '${dayBefore(2)}T14:30' where title = '${title}'`,
  );
}

/**
 * What a photoshoot was, from when Sorties had those: two people run it, one
 * has a role on it, and it keeps a photo itself.
 */
export function makePhotoshoot(title: string, client: Person, cast: Person) {
  const sortie = `from sortie where title = '${title}'`;
  write(
    `insert into sortie_photo (id, sortie_id, object_key, content_type, size_bytes, uploaded_by, created_at) select '${randomUUID()}', id, 'gone', 'image/webp', 1, led_by, 1 ${sortie}`,
  );
  const idOf = ({ email }: Person) =>
    `(select id from user where email = '${email}')`;
  write(
    `insert into sortie_cast (id, sortie_id, user_id, role, display_name, created_at) select '${randomUUID()}', id, ${idOf(cast)}, 'cosplayer', '${cast.name}', 1 ${sortie}`,
  );
  write(
    `update sortie set kind = 'shoot', status = 'delivered', requested_by = ${idOf(client)} where title = '${title}'`,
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
  sortie: { title: string; guests?: string },
): Promise<string> {
  await makeQuickly(page, sortie.title);
  if (sortie.guests) {
    await page.getByRole("button", { name: "Invite people" }).click();
    await page
      .getByRole("combobox", { name: "Who to invite" })
      .fill(sortie.guests);
    const save = page.getByRole("button", { name: "Save the guests" });
    await save.click();
    // The form closes by changing the address, which would stop another visit.
    await expect(save).toBeHidden();
    await expect(page.getByText(sortie.guests).first()).toBeVisible();
  }
  return page.url();
}
