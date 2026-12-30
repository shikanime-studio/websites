import type { Browser, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { answerForAccounts } from "./accounts";

/** Sharing a project with someone. The test answers as Accounts. */

const someone = fc.record({
  sub: fc.uuid(),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  email: fc.uuid().map((id) => `${id}@example.com`),
  email_verified: fc.constant(true),
});
const story = fc.record({
  owner: someone,
  guest: someone,
  project: fc.stringMatching(/^[A-Z][a-z]{3,9} [a-z]{3,9}$/),
});

const phone = { width: 390, height: 844 };

/** The page of shared projects, for who just signed in there. */
async function enter(
  browser: Browser,
  person: { readonly sub: string; readonly name: string },
): Promise<Page> {
  const context = await browser.newContext({ viewport: phone });
  const page = await context.newPage();
  const accounts = await answerForAccounts(person);
  try {
    await page.goto("/shared");
    await page
      .getByRole("main")
      .getByRole("button", { name: "Sign in" })
      .click();
    await expect(page.getByLabel("Name of the project")).toBeVisible();
  } finally {
    accounts.closeAllConnections();
    accounts.close();
  }
  return page;
}

test("someone shares a project, and a guest joins it", async ({ browser }) => {
  test.slow();
  const [told] = await fc.sample(story, { numRuns: 1 });
  const { owner, guest, project } = told!;
  const mine = await enter(browser, owner);
  await mine.getByLabel("Name of the project").fill(project);
  await mine.getByRole("button", { name: "Make a project" }).click();
  await expect(mine.getByRole("heading", { name: project })).toBeVisible();

  await mine.getByLabel("Email address").fill("nobody");
  await mine.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(mine.getByRole("alert")).toHaveText(
    "This is not an email address.",
  );
  // As people write it on a phone.
  await mine.getByLabel("Email address").fill(guest.email.toUpperCase());
  await mine.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(
    mine.getByRole("list", { name: "Invited" }).getByText(guest.email),
  ).toBeVisible();

  const theirs = await enter(browser, guest);
  await expect(
    theirs.getByText(`${owner.name} invites you to ${project}`),
  ).toBeVisible();
  await theirs.getByRole("button", { name: "Join" }).click();
  await theirs.getByRole("link", { name: new RegExp(project) }).click();
  await expect(theirs.getByText(`${guest.name} (you)`)).toBeVisible();
  // They see what only the owner does, and can't do it.
  await expect(theirs.getByLabel("Email address")).toBeDisabled();
  await expect(theirs.getByRole("button", { name: "Rename" })).toBeDisabled();

  await mine.reload();
  const people = mine.getByRole("list", { name: "People" });
  await expect(people.getByText(guest.name, { exact: true })).toBeVisible();
  await mine.getByRole("button", { name: `Remove ${guest.name}` }).click();
  await mine
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(people.getByText(guest.name, { exact: true })).toBeHidden();

  await theirs.reload();
  await expect(
    theirs.getByRole("heading", { name: "There is no such project" }),
  ).toBeVisible();
});
