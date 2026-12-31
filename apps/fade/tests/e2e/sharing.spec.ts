import type { Browser, Page } from "@playwright/test";
import type { FakePerson } from "../testings/studio";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "../testings/drive";
import {
  enter,
  fixture,
  openFolder,
  press,
  versions,
} from "../testings/folder";
import { FakeStudio } from "../testings/studio";

/** Two people in one project. Boites and Fade's own server are the test's. */

const aiko: FakePerson = {
  id: "aiko",
  name: "Aiko",
  email: "aiko@example.com",
};
const ren: FakePerson = { id: "ren", name: "Ren", email: "ren@example.com" };
const camera = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");
const phone = { width: 390, height: 844 };

test.beforeEach(() => {
  test.setTimeout(240_000);
});

class Studio {
  readonly server = new FakeStudio();
  readonly boites = new FakeDrive();

  readonly browser: Browser;

  constructor(browser: Browser) {
    this.browser = browser;
  }

  async visit(person: FakePerson, viewport?: typeof phone): Promise<Page> {
    const context = await this.browser.newContext(viewport && { viewport });
    await this.boites.serve(context);
    await this.server.signIn(context, person);
    return context.newPage();
  }

  get box() {
    const [id = ""] = this.server.projects.keys();
    return this.boites.box(id);
  }
}

const share = (page: Page) => page.getByRole("dialog", { name: /^Share/ });

async function openShare(page: Page) {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(share(page)).toBeVisible();
}

async function invite(page: Page, email: string, role?: string) {
  if (role !== undefined) {
    await share(page)
      .getByRole("combobox", { name: "What they may do" })
      .click();
    await page.getByRole("option", { name: role }).click();
  }
  await share(page).getByLabel("Email address").fill(email);
  await share(page)
    .getByRole("button", { name: "Invite", exact: true })
    .click();
  await expect(
    share(page).getByRole("list", { name: "Invited" }).getByText(email),
  ).toBeVisible({ timeout: 30_000 });
}

/** A project of Aiko's on their computer, which Ren was invited to. */
async function invited(browser: Browser, role?: string) {
  const studio = new Studio(browser);
  const mine = await studio.visit(aiko);
  await openFolder(mine, [camera]);
  await enter(mine, "Library");
  await openShare(mine);
  await invite(mine, ren.email, role);
  const theirs = await studio.visit(ren, phone);
  await theirs.goto("/");
  await expect(theirs.getByText(/^Aiko invites you to /)).toBeVisible();
  return { studio, mine, theirs };
}

/** A photo in the Library, where a project opens. */
const tile = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}` });

const card = (page: Page) => page.getByRole("article");

async function join(page: Page) {
  await page.getByRole("button", { name: "Join" }).click();
  await expect(card(page)).toContainText("Synced");
  await card(page)
    .getByRole("button", { name: /^Open / })
    .click();
  await expect(tile(page, camera.name)).toBeVisible({ timeout: 60_000 });
}

test("someone shares a project, and both work on its photos", async ({
  browser,
}) => {
  const { studio, mine, theirs } = await invited(browser);
  // The others need it, so it can't be off any more.
  const sync = share(mine).getByRole("switch", { name: "Sync with Boites" });
  await expect(sync).toBeChecked();
  await expect(sync).toBeDisabled();
  await expect(share(mine).getByText("Everything is synced")).toBeVisible();
  await mine.keyboard.press("Escape");

  await join(theirs);
  studio.boites.put(
    other.name,
    Buffer.from(other.bytes),
    [...studio.server.projects.keys()][0]!,
  );
  await expect(tile(theirs, other.name)).toBeVisible({ timeout: 60_000 });

  await enter(mine, "Color");
  await press(mine, "Exposure", "ArrowRight", 5);
  const written = () =>
    studio.box.get("_DSC0385.fade.tif")?.toString("latin1") ?? "";
  await expect.poll(written, { timeout: 60_000 }).toContain("exposure");
  await tile(theirs, camera.name).click();
  await theirs
    .getByRole("navigation", { name: "Fade" })
    .getByRole("link", { name: "Edit", exact: true })
    .click();
  await theirs.getByRole("button", { name: "Versions", exact: true }).click();
  // A slow machine rests between two presses, and saves a version at each.
  await expect
    .poll(() => versions(theirs).count(), { timeout: 60_000 })
    .toBeGreaterThan(1);
});

test("who can only look changes nothing for the others", async ({
  browser,
}) => {
  const { studio, theirs } = await invited(browser, "Can look");
  await join(theirs);
  await openShare(theirs);
  // They see what only the owner does, and can't do it.
  await expect(share(theirs).getByLabel("Email address")).toBeDisabled();
  await expect(share(theirs).getByText("Ren (you)")).toBeVisible();
  await theirs.keyboard.press("Escape");
  const before = [...studio.box.keys()];
  await theirs.waitForTimeout(3000);
  expect([...studio.box.keys()]).toEqual(before);
});

test("someone leaves a project, and its owner deletes it", async ({
  browser,
}) => {
  const { studio, mine, theirs } = await invited(browser);
  await join(theirs);
  await openShare(theirs);
  await share(theirs)
    .getByRole("button", { name: "Leave the project" })
    .click();
  await theirs
    .getByRole("alertdialog")
    .getByRole("button", { name: "Leave the project" })
    .click();
  await expect(theirs).toHaveURL(/\/$/);
  await expect(theirs.getByText("No projects yet")).toBeVisible();
  await theirs.reload();
  await expect(theirs.getByText("No projects yet")).toBeVisible();

  await mine.keyboard.press("Escape");
  await mine.goto("/");
  await expect(card(mine)).toContainText("Synced");
  await mine.getByRole("button", { name: /^More for/ }).click();
  await mine.getByRole("menuitem", { name: "Delete" }).click();
  await mine
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(mine.getByText("No projects yet")).toBeVisible();
  expect(studio.server.projects.size).toBe(0);
  await expect.poll(() => studio.boites.files.size).toBe(0);
});

test("who is removed is told so, and gets nothing more", async ({
  browser,
}) => {
  const { studio, theirs } = await invited(browser);
  await join(theirs);
  studio.server.remove(ren);
  await theirs.reload();
  await openShare(theirs);
  await expect(
    share(theirs).getByText("You are not in this project any more"),
  ).toBeVisible();
});

test("an invitation can be declined, made again and taken back", async ({
  browser,
}) => {
  const { mine, theirs } = await invited(browser);
  const offer = theirs.getByText(/^Aiko invites you to /);
  await theirs.getByRole("button", { name: "Decline" }).click();
  await expect(offer).toHaveCount(0);
  await expect(theirs.getByText("No projects yet")).toBeVisible();

  await mine.reload();
  await expect(share(mine)).toBeVisible();
  await expect(share(mine).getByRole("list", { name: "Invited" })).toHaveCount(
    0,
  );
  await share(mine).getByLabel("Email address").fill("nobody");
  await share(mine)
    .getByRole("button", { name: "Invite", exact: true })
    .click();
  await expect(
    share(mine).getByText("This is not an email address."),
  ).toBeVisible();
  await invite(mine, ren.email);
  await theirs.reload();
  await expect(offer).toBeVisible();
  await share(mine)
    .getByRole("button", {
      name: `Take back the invitation for ${ren.email}`,
    })
    .click();
  await expect(share(mine).getByRole("list", { name: "Invited" })).toHaveCount(
    0,
  );

  // It was still on their page.
  await theirs.getByRole("button", { name: "Join" }).click();
  await expect(
    theirs.getByText("This invitation is not there any more.").first(),
  ).toBeVisible();
});

test("a project opens on another computer of the same person", async ({
  browser,
}) => {
  const studio = new Studio(browser);
  const one = await studio.visit(aiko);
  await openFolder(one, [camera]);
  await enter(one, "Library");
  await openShare(one);
  await share(one).getByRole("switch", { name: "Sync with Boites" }).click();
  await expect(share(one).getByText("Everything is synced")).toBeVisible();

  const another = await studio.visit(aiko);
  await another.goto("/");
  await expect(card(another)).toContainText("By Aiko");
  await card(another)
    .getByRole("button", { name: /^Open / })
    .click();
  await expect(tile(another, camera.name)).toBeVisible({ timeout: 60_000 });
  // The old address of shared projects leads home.
  await another.goto("/shared");
  await expect(card(another)).toContainText("1 photo");
});

test("who is signed out is asked to sign in, and keeps the photos open", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await enter(page, "Library");
  await openShare(page);
  await expect(
    share(page).getByRole("button", { name: "Sign in" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tile(page, camera.name)).toBeVisible();
});
