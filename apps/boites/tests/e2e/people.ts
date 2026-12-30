import type { BrowserContext, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { expect } from "@playwright/test";
import { someoneNew } from "@shikanime-studio/config/offline-tests";
import { developmentSite } from "@shikanime-studio/design/ports";
import { environment } from "./environment";

/** The apps share localhost in development, so each has cookies of its own. */
const cookiesOf = (baseURL: string) =>
  baseURL === developmentSite("boites")
    ? { cookiePrefix: `studio-${new URL(baseURL).port}` }
    : {};

/** Changes the database of the server, as someone else would. */
export const run = (sql: string, tries = 5): void => {
  const command = ["exec", "wrangler", "d1", "execute", "boites", "--local"];
  try {
    execFileSync("pnpm", [...command, "--command", sql], { stdio: "pipe" });
  } catch (error) {
    // Another test changes it at this moment.
    if (tries <= 1 || !String(error).includes("SQLITE_BUSY")) throw error;
    run(sql, tries - 1);
  }
};

/**
 * Someone new, signed in. Accounts is another site, so it is written down here
 * what it would have said: who they are there.
 */
export async function signIn(context: BrowserContext, baseURL = "") {
  const { id, name } = await someoneNew(context, {
    baseURL,
    ...cookiesOf(baseURL),
    secret: environment.BETTER_AUTH_SECRET,
    run: (sql) => run(sql),
  });
  const person = `accounts-${id}`;
  run(
    `insert into account (id, account_id, provider_id, user_id, created_at, updated_at)
       values ('${id}', '${person}', 'accounts', '${id}', 0, 0);`,
  );
  return { id, name, person };
}

/** Someone new who has room in the studio's storage. */
export async function signInWithRoom(context: BrowserContext, baseURL = "") {
  const someone = await signIn(context, baseURL);
  run(
    `insert into person (id, storage_since) values ('${someone.person}', 1);`,
  );
  return someone;
}

/** Their files, or what the page says in place of them. */
export const openFiles = (page: Page, title = "Your files") =>
  // A new dev server may reload the page while it compiles the app.
  expect(async () => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });

/** What the app says about what was just done. */
export const said = (page: Page, words: string) =>
  page.getByRole("region", { name: "Notifications" }).getByText(words);

/** Up to the top folder, as a phone does it. */
export const goBackToTop = async (page: Page) => {
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Your files", exact: true }),
  ).toBeVisible();
};

export const act = async (page: Page, name: string, action: string) => {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
};

export const makeFolder = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
};

export const openFolder = async (page: Page, name: string) => {
  await page
    .getByRole("list", { name: "Folders" })
    .getByRole("link", { name, exact: true })
    .click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
};

export const filesIn = (page: Page) =>
  page.getByRole("list", { name: "Files" }).getByRole("listitem");

/** All that a person has room for, which their limit says. */
const Room = 1024 ** 3;

/**
 * As if they had filled their room from another device, for as long as `during`
 * takes. It counts for the room of everyone, which the other tests need.
 */
export async function filled(person: string, during: () => Promise<void>) {
  const take = (bytes: number) =>
    run(`update person set used_bytes = ${bytes} where id = '${person}';`);
  take(Room);
  try {
    await during();
  } finally {
    take(0);
  }
}
