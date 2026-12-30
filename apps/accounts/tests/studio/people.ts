import type { Browser, Locator, Page } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { checkAddress, signIn } from "../e2e/people";
import { leaveGoogleOut } from "../e2e/without-google";

/** The apps that people sign in to with their account. */
export const signedInApps = [
  "boites",
  "reiya",
  "fade",
  "transfert",
  "sorties",
  "support",
] as const satisfies readonly AppName[];

const givenName = /^[A-Z][a-z]{4,9}$/;

export interface Person {
  readonly name: string;
  readonly page: Page;
}

/** Someone with a studio account and a browser, who is in no other app yet. */
export async function person(
  browser: Browser,
  {
    email = `${randomUUID()}@example.com`,
    name: known,
    ...options
  }: Parameters<Browser["newContext"]>[0] & {
    email?: string;
    name?: string;
  } = {},
): Promise<Person> {
  const name = known ?? (await generated("Who", fc.stringMatching(givenName)));
  const context = await ownBrowser(browser, {
    storageState: answeredNo("accounts"),
    ...options,
  });
  await leaveGoogleOut(context);
  const page = await context.newPage();
  await signIn(page, { name, email });
  await checkAddress(email);
  return { name, page };
}

/**
 * A press before the page is alive does nothing, and gives no error. This
 * presses until it had its effect, so it is only for what can be pressed twice.
 */
export const pressUntil = (button: Locator, isDone: () => Promise<void>) =>
  expect(async () => {
    if (await button.isVisible()) await button.click({ timeout: 2000 });
    await isDone();
  }).toPass({ timeout: 90_000 });

const question = (page: Page) =>
  page.getByRole("heading", { name: "Allow access?" });

/** Answers what Accounts asks for an app. */
export async function answer(page: Page, choice: "Allow" | "Not now") {
  await expect(question(page)).toBeVisible({ timeout: 60_000 });
  await pressUntil(
    page.getByRole("button", { name: choice, exact: true }),
    () => expect(question(page)).toHaveCount(0, { timeout: 10_000 }),
  );
}

/** The menu in the header of an app where they are signed in. */
export const menuOf = ({ page, name }: Person) =>
  page.getByRole("banner").getByRole("button", { name });

/** The way in from the header, which is a link in some apps. */
export function wayIn(page: Page) {
  const header = page.getByRole("banner");
  const name = "Sign in";
  return header
    .getByRole("button", { name })
    .or(header.getByRole("link", { name }));
}

/** Opens an app and goes to Accounts from its header, as someone new to it. */
export async function askToEnter({ page }: Person, app: AppName) {
  await page.goto(developmentSite(app));
  await pressUntil(wayIn(page), () =>
    page.waitForURL(`${developmentSite("accounts")}/consent?**`, {
      timeout: 15_000,
    }),
  );
}

/** Signs in to an app for the first time. */
export async function enterApp(who: Person, app: AppName) {
  await askToEnter(who, app);
  await answer(who.page, "Allow");
  await who.page.waitForURL(`${developmentSite(app)}/**`);
  await expect(menuOf(who)).toBeVisible();
}
