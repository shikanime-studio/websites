import type { Page } from "@playwright/test";
import type { Person } from "../testings/people";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import {
  openPicture,
  openProject,
  picture,
  startProject,
  toAllPhotos,
  withoutFolders,
} from "../testings/fade";
import { answer, enterApp, person } from "../testings/people";
import { giveRoom } from "../testings/room";

/**
 * A project of Fade from its first day to its last, for its owner and for who
 * is invited. Fade, Boites and Accounts are all real.
 */

const fade = developmentSite("fade");
const slow = { timeout: 90_000 };

const share = (page: Page) => page.getByRole("dialog", { name: /^Share/ });
const people = (page: Page) =>
  share(page).getByRole("list", { name: "People" }).getByRole("listitem");
const versions = (page: Page) =>
  page
    .getByRole("list", { name: "Versions", exact: true })
    .getByRole("listitem");

async function openShare(page: Page) {
  await toAllPhotos(page);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(share(page)).toBeVisible();
}

/** Invites the first one, for which Boites has to be allowed in a window. */
async function inviteFirst(page: Page, email: string) {
  await share(page).getByLabel("Email address").fill(email);
  const asking = page.waitForEvent("popup");
  await share(page)
    .getByRole("button", { name: "Invite", exact: true })
    .click();
  await answer(await asking, "Allow");
  await expect(
    share(page).getByRole("list", { name: "Invited" }).getByText(email),
  ).toBeVisible(slow);
}

async function join({ page }: Person, title: string) {
  await page.goto(fade);
  await expect(page.getByText(`invites you to ${title}`)).toBeVisible();
  await page.getByRole("button", { name: "Join" }).click();
  await openProject(page, title);
  await expect(
    page.getByRole("button", { name: `Select ${picture}` }),
  ).toBeVisible(slow);
}

/** Makes the photo as bright as it gets. */
async function brighten(page: Page) {
  await openPicture(page);
  const exposure = page.getByRole("slider", { name: "Exposure", exact: true });
  if (!(await exposure.isVisible())) {
    await page
      .getByRole("group", { name: "Color", exact: true })
      .getByRole("button", { name: "Color", exact: true })
      .first()
      .click();
  }
  await exposure.press("End");
  await expect(versions(page)).toHaveCount(2);
}

test("a project is shared, edited by two people, and ended", async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const title = await generated(
    "The project",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  const email = `guest-${randomUUID()}@example.com`;
  const owner = await person(browser);
  const guest = await person(browser, { email });
  await withoutFolders(owner.page);

  await test.step("the owner makes it, and invites someone", async () => {
    await enterApp(owner, "fade");
    await giveRoom(owner);
    await startProject(owner.page, title);
    await openShare(owner.page);
    await inviteFirst(owner.page, email.toUpperCase());
    await expect(
      share(owner.page).getByRole("switch", { name: "Sync with Boites" }),
    ).toBeChecked(slow);
    await expect(
      share(owner.page).getByRole("status", { name: "Sync progress" }),
    ).toBeEmpty(slow);
  });

  await test.step("the guest joins, and edits the photo", async () => {
    await enterApp(guest, "fade");
    await join(guest, title);
    await brighten(guest.page);
  });

  await test.step("the owner has the edits", async () => {
    await owner.page.keyboard.press("Escape");
    await openShare(owner.page);
    await expect(people(owner.page)).toHaveCount(2);
    await owner.page.keyboard.press("Escape");
    await openPicture(owner.page);
    await expect(versions(owner.page)).toHaveCount(2, slow);
  });

  await test.step("who is removed gets nothing more", async () => {
    await openShare(owner.page);
    await share(owner.page)
      .getByRole("button", { name: `Remove ${guest.name}` })
      .click();
    await owner.page
      .getByRole("button", { name: "Remove", exact: true })
      .click();
    await expect(people(owner.page)).toHaveCount(1);
    await guest.page.reload();
    // Their files were only in the Boites of the owner.
    await expect(
      guest.page.getByText("You are not in this project any more").last(),
    ).toBeVisible(slow);
    await expect(guest.page.locator("canvas")).toHaveCount(0);
  });

  await test.step("the owner deletes it", async () => {
    const { page } = owner;
    await page.goto(fade);
    await page.getByRole("button", { name: /^More for/ }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByText("No projects yet")).toBeVisible();
    await page.reload();
    await expect(page.getByText("No projects yet")).toBeVisible();
  });
});
