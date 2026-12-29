import type { Browser, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { checkAddress, signIn } from "./people";
import { leaveGoogleOut, test } from "./without-google";

/** Not wanting to be in a project: before joining it, and after. */

// Several people take part in each, one after the other.
test.describe.configure({ timeout: 60_000 });

const names = fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{3,10}$/), {
  minLength: 3,
  maxLength: 3,
});

const people = (page: Page) =>
  page.getByRole("list", { name: "People" }).getByRole("listitem");
const invited = (page: Page) => page.getByRole("list", { name: "Invited" });

async function person(browser: Browser, name: string) {
  const context = await ownBrowser(browser, {
    viewport: { width: 390, height: 844 },
  });
  await leaveGoogleOut(context);
  const page = await context.newPage();
  const { email } = await signIn(page, { name });
  await checkAddress(email);
  return { page, email };
}

const openProjects = (page: Page) =>
  page.goto("/settings/projects", { waitUntil: "networkidle" });

/** A project of someone, with someone else who was invited to it. */
async function invitation(browser: Browser) {
  const [title = "", ownerName = "", guestName = ""] = await generated(
    "The project and its people",
    names,
  );
  const owner = await person(browser, ownerName);
  const guest = await person(browser, guestName);
  await openProjects(owner.page);
  await owner.page.getByLabel("Name of the project").fill(title);
  await owner.page.getByRole("button", { name: "Make a project" }).click();
  await expect(owner.page.getByRole("heading", { name: title })).toBeVisible();
  const invite = async () => {
    await owner.page.getByLabel("Email address").fill(guest.email);
    await owner.page
      .getByRole("button", { name: "Invite", exact: true })
      .click();
    await expect(invited(owner.page).getByText(guest.email)).toBeVisible();
  };
  await invite();
  return {
    title,
    guestName,
    owner: owner.page,
    guest: guest.page,
    email: guest.email,
    invite,
  };
}

const offer = (page: Page, title: string) =>
  page.getByText(`invites you to ${title}`);

test("an invitation can be declined, and made again", async ({ browser }) => {
  const { title, owner, guest, invite } = await invitation(browser);
  await openProjects(guest);
  await guest.getByRole("button", { name: "Decline" }).click();
  await expect(offer(guest, title)).toHaveCount(0);
  await openProjects(guest);
  await expect(guest.getByText("No projects yet")).toBeVisible();
  await expect(offer(guest, title)).toHaveCount(0);

  await owner.reload({ waitUntil: "networkidle" });
  await expect(people(owner)).toHaveCount(1);
  await expect(invited(owner)).toHaveCount(0);
  await invite();
  await openProjects(guest);
  await expect(offer(guest, title)).toBeVisible();
});

test("an invitation that is taken back can't be joined any more", async ({
  browser,
}) => {
  const { title, owner, guest, email } = await invitation(browser);
  await openProjects(guest);
  await expect(offer(guest, title)).toBeVisible();
  await owner
    .getByRole("button", { name: `Take back the invitation for ${email}` })
    .click();
  await expect(invited(owner)).toHaveCount(0);

  // It was still on their page.
  await guest.getByRole("button", { name: "Join" }).click();
  // On the page, and said to who can't see it.
  await expect(
    guest.getByText("This invitation is not there any more.").first(),
  ).toBeVisible();
  await openProjects(guest);
  await expect(guest.getByText("No projects yet")).toBeVisible();
  await owner.reload();
  await expect(people(owner)).toHaveCount(1);
});

test("someone leaves a project, which is then closed to them", async ({
  browser,
}) => {
  const { title, guestName, owner, guest } = await invitation(browser);
  await openProjects(guest);
  await guest.getByRole("button", { name: "Join" }).click();
  await guest
    .getByRole("list", { name: "Projects" })
    .getByRole("link", { name: title })
    .click();
  await expect(guest.getByRole("heading", { name: title })).toBeVisible();
  const address = guest.url();
  await owner.reload({ waitUntil: "networkidle" });
  await expect(people(owner)).toHaveCount(2);
  // The owner can only delete it.
  await expect(
    owner.getByRole("button", { name: "Leave the project" }),
  ).toHaveCount(0);

  await guest.getByRole("button", { name: "Leave the project" }).click();
  await guest
    .getByRole("alertdialog")
    .getByRole("button", { name: "Leave the project" })
    .click();
  await expect(guest).toHaveURL(/\/settings\/projects$/);
  await expect(guest.getByRole("link", { name: title })).toHaveCount(0);
  await guest.goto(address);
  await expect(guest.getByText("There is no such project")).toBeVisible();

  await owner.reload();
  await expect(people(owner)).toHaveCount(1);
  await expect(owner.getByText(guestName)).toHaveCount(0);
});
