import type { Browser, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import * as fc from "fast-check";
import { answerForAccounts } from "./accounts";
import {
  answerFolder,
  createProject,
  fixture,
  openMade,
  pageTab,
  photo,
} from "./folder";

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

const letIn = (page: Page) =>
  page.getByRole("switch", { name: "Let my other devices in" });

/** A dev server that just started may load the page again over a press. */
async function signIn(page: Page, name: string) {
  const banner = page.getByRole("banner");
  const key = banner.getByRole("button", { name: "Sign in" });
  const own = banner.getByRole("button", { name });
  await expect(async () => {
    await page.goto("/projects");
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
    storageState: answeredNo("fade"),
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

/** Has a folder with a photo in a project, and lets the others in. */
async function computer(browser: Browser, person: Person) {
  const page = await device(browser, person);
  await page.goto("/projects?new=true");
  await answerFolder(page, "Harbor", [camera]);
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await createProject(page);
  await page.goto("/settings?section=devices");
  await expect(letIn(page)).not.toBeChecked();
  await letIn(page).click();
  await expect(page.getByText("On. 1 folder can be opened.")).toBeVisible();
  return page;
}

/** The question for another device, in a new project. */
async function ask(page: Page) {
  await page.goto("/projects?new=true");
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

  // Nobody gets in any more once it is off, and it goes from the list.
  await letIn(there).click();
  const again = await ask(here);
  await expect(again.getByText("No other device is open")).toBeVisible();
  // It comes back by itself.
  await letIn(there).click();
  await expect(
    again.getByRole("button", { name: "Chrome, Linux" }),
  ).toBeVisible();
});

test("who is not signed in is asked to, on both sides", async ({ page }) => {
  await page.goto("/settings?section=devices");
  await expect(letIn(page)).toBeDisabled();
  await expect(
    page.getByRole("main").getByRole("button", { name: "Sign in" }),
  ).toBeVisible();
  const dialog = await ask(page);
  await expect(dialog.getByRole("button", { name: "Sign in" })).toBeVisible();
});
