import type { Browser, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { trouble, troubleWith } from "@shikanime-studio/config/attention";
import * as fc from "fast-check";
import { answerForAccounts } from "../testings/accounts";
import {
  answerFolder,
  createProject,
  fixture,
  openMade,
  pageTab,
  photo,
} from "../testings/folder";

/**
 * Two devices of one person: photos of a folder on the first are opened on the
 * second, a phone, straight from one to the other.
 */

const camera = fixture("_DSC0385.JPG");
const phone = { width: 390, height: 844 };

const anyone = fc.record({
  sub: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc.emailAddress({ size: "small" }),
  email_verified: fc.constant(true),
});
/** Two of them, who are not the same. */
async function people() {
  const pairs = fc.tuple(anyone, anyone);
  const [pair] = await fc.sample(pairs, { numRuns: 1 });
  return pair!;
}

type Person = Awaited<ReturnType<typeof people>>[number];

/** A dev server that just started may load the page again over a press. */
async function signIn(page: Page, name: string) {
  const banner = page.getByRole("banner");
  const key = banner.getByRole("button", { name: "Sign in" });
  const own = banner.getByRole("button", { name });
  await expect(async () => {
    await page.goto("/");
    await expect(key.or(own)).toBeVisible({ timeout: 20_000 });
    if (await key.isVisible()) await key.click();
    await expect(own).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 120_000 });
}

/** A browser of its own, as another device has. */
async function device(
  browser: Browser,
  person: Person,
  viewport?: typeof phone,
) {
  const context = await browser.newContext({
    ...(viewport && { viewport }),
  });
  const page = await context.newPage();
  const accounts = await answerForAccounts(person);
  try {
    await signIn(page, person.name);
  } finally {
    accounts.close();
  }
  return page;
}

/** Has a folder with a photo in a project. Nothing else is to be done. */
async function computer(browser: Browser, person: Person) {
  const page = await device(browser, person);
  await page.goto("/?new=true");
  await answerFolder(page, "Harbor", [camera]);
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await createProject(page);
  return page;
}

/** The question for another device, in a new project. */
async function ask(page: Page) {
  await page.goto("/?new=true");
  await page
    .getByRole("button", { name: "Choose from another device" })
    .click();
  return page.getByRole("dialog", { name: "Choose from another device" });
}

test("a phone opens a folder of the computer, and nobody else can", async ({
  browser,
}) => {
  const [person, stranger] = await people();
  const there = await computer(browser, person);
  const here = await device(browser, person, phone);

  const dialog = await ask(here);
  await dialog.getByRole("button", { name: "Chrome, Linux" }).click();
  await dialog.getByRole("button", { name: "Harbor" }).click();
  await expect(dialog.getByText("1 file")).toBeVisible();
  await dialog.getByRole("button", { name: "Choose this folder" }).click();
  await createProject(here);
  await openMade(here);
  await pageTab(here, "Edit").click();
  await expect(photo(here, camera.name)).toBeVisible();

  // The room of someone else is another one.
  const other = await device(browser, stranger, phone);
  const theirs = await ask(other);
  await expect(theirs.getByText("No other device is open")).toBeVisible();

  // Without a folder of its own, the phone is not there to be opened.
  const back = await ask(there);
  await expect(back.getByText("No other device is open")).toBeVisible();

  // It goes from the list with its page.
  await there.close();
  const again = await ask(here);
  await expect(again.getByText("No other device is open")).toBeVisible();
});

test("the sign tells when the others can't find this one", async ({
  browser,
}) => {
  const [person] = await people();
  const page = await computer(browser, person);
  const words = "Your other devices can't find this one";
  await expect(trouble(page, words)).toHaveCount(0);
  let isAway = true;
  await page.routeWebSocket(/\/api\/devices/, async (socket) => {
    if (isAway) await socket.close();
    else socket.connectToServer();
  });
  await page.reload();
  await expect(trouble(page, words)).toBeAttached({ timeout: 40_000 });
  await troubleWith(page, words);
  // And it is gone by itself.
  isAway = false;
  await expect(trouble(page, words)).toHaveCount(0, { timeout: 40_000 });
});

test("who is not signed in is asked to", async ({ page }) => {
  const dialog = await ask(page);
  await expect(dialog.getByRole("button", { name: "Sign in" })).toBeVisible();
});
