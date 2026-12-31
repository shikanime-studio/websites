import type { Browser, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { enterShared } from "./accounts";
import { FakeDrive } from "./drive";

/** Sharing a project with someone. The test answers as Accounts. */

test.describe.configure({ mode: "default" });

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

const sent = fc.record({
  id: fc.stringMatching(/^[a-z0-9]{20}$/),
  number: fc.integer({ min: 1, max: 99 }),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  photos: fc.integer({ min: 1, max: 50 }),
  expiresAt: fc
    .integer({ min: 1, max: 30 })
    .map((days) => Date.now() + days * 86_400_000),
});

/** On a phone. */
const enter = (browser: Browser, person: Parameters<typeof enterShared>[1]) =>
  enterShared(browser, person, { width: 390, height: 844 });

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
  await expect(
    mine
      .getByRole("alert")
      .filter({ hasText: "This is not an email address." }),
  ).toBeVisible();
  // As people write it on a phone.
  await mine.getByLabel("Email address").fill(guest.email.toUpperCase());
  await mine.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(
    mine.getByRole("list", { name: "Invited" }).getByText(guest.email),
  ).toBeVisible();

  // A release that was sent is there until its link ends.
  const id = mine.url().split("/").at(-1);
  const release = await generated("Release", sent);
  await mine.evaluate(
    async ([project, release]) => {
      const call = {
        ...{ _tag: "Request", id: "1", tag: "keepRelease", headers: [] },
        payload: { project, release },
      };
      const headers = { "content-type": "application/json" };
      const body = JSON.stringify([call]);
      await fetch("/rpc", { method: "POST", headers, body });
    },
    [id, release] as const,
  );
  await mine.reload();

  const theirs = await enter(browser, guest);
  await expect(
    theirs.getByText(`${owner.name} invites you to ${project}`),
  ).toBeVisible();
  await theirs.getByRole("button", { name: "Join" }).click();
  await theirs.getByRole("link", { name: new RegExp(project) }).click();
  await expect(theirs.getByText(`${guest.name} (you)`)).toBeVisible();
  const releases = theirs.getByRole("list", { name: "Sent photos" });
  await expect(releases).toContainText(
    `Release ${release.number}: ${release.name}`,
  );
  await expect(releases).toContainText(`from ${owner.name}`);
  await expect(releases.getByRole("link")).toHaveAttribute(
    ...(["href", new RegExp(`/t/${release.id}$`)] as const),
  );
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

const people = (page: Page) =>
  page.getByRole("list", { name: "People" }).getByRole("listitem");
const invited = (page: Page) => page.getByRole("list", { name: "Invited" });

/** A project of someone, with someone else who was invited to it. */
async function invitation(browser: Browser) {
  const [told] = await fc.sample(story, { numRuns: 1 });
  const { owner, guest, project } = told!;
  const mine = await enter(browser, owner);
  await mine.getByLabel("Name of the project").fill(project);
  await mine.getByRole("button", { name: "Make a project" }).click();
  await expect(mine.getByRole("heading", { name: project })).toBeVisible();
  const invite = async () => {
    await mine.getByLabel("Email address").fill(guest.email);
    await mine.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(invited(mine).getByText(guest.email)).toBeVisible();
  };
  await invite();
  const theirs = await enter(browser, guest);
  const offer = theirs.getByText(`${owner.name} invites you to ${project}`);
  await expect(offer).toBeVisible();
  return { guest, project, mine, theirs, offer, invite };
}

test("an invitation can be declined, and made again", async ({ browser }) => {
  test.slow();
  const { mine, theirs, offer, invite } = await invitation(browser);
  await theirs.getByRole("button", { name: "Decline" }).click();
  await expect(offer).toHaveCount(0);
  await theirs.reload();
  await expect(theirs.getByText("No projects yet")).toBeVisible();
  await expect(offer).toHaveCount(0);

  await mine.reload();
  await expect(people(mine)).toHaveCount(1);
  await expect(invited(mine)).toHaveCount(0);
  await invite();
  await theirs.reload();
  await expect(offer).toBeVisible();
});

test("an invitation that is taken back can't be joined any more", async ({
  browser,
}) => {
  test.slow();
  const { guest, mine, theirs } = await invitation(browser);
  await mine
    .getByRole("button", {
      name: `Take back the invitation for ${guest.email}`,
    })
    .click();
  await expect(invited(mine)).toHaveCount(0);

  // It was still on their page.
  await theirs.getByRole("button", { name: "Join" }).click();
  // On the page, and said to who can't see it.
  await expect(
    theirs.getByText("This invitation is not there any more.").first(),
  ).toBeVisible();
  await theirs.reload();
  await expect(theirs.getByText("No projects yet")).toBeVisible();
  await mine.reload();
  await expect(people(mine)).toHaveCount(1);
});

test("someone leaves a project, which is then closed to them", async ({
  browser,
}) => {
  test.slow();
  const { guest, project, mine, theirs } = await invitation(browser);
  await theirs.getByRole("button", { name: "Join" }).click();
  await theirs.getByRole("link", { name: project }).click();
  await expect(theirs.getByRole("heading", { name: project })).toBeVisible();
  const address = theirs.url();
  await mine.reload();
  await expect(people(mine)).toHaveCount(2);
  // The owner can only delete it.
  await expect(
    mine.getByRole("button", { name: "Leave the project" }),
  ).toHaveCount(0);

  await theirs.getByRole("button", { name: "Leave the project" }).click();
  await theirs
    .getByRole("alertdialog")
    .getByRole("button", { name: "Leave the project" })
    .click();
  await expect(theirs).toHaveURL(/\/shared$/);
  await expect(theirs.getByRole("link", { name: project })).toHaveCount(0);
  await theirs.goto(address);
  await expect(theirs.getByText("There is no such project")).toBeVisible();

  await mine.reload();
  await expect(people(mine)).toHaveCount(1);
  await expect(mine.getByText(guest.name)).toHaveCount(0);
});

test("the files of a project are on its page, for everyone in it", async ({
  browser,
}) => {
  test.slow();
  const { mine, theirs, project } = await invitation(browser);
  await theirs.getByRole("button", { name: "Join" }).click();
  await theirs.getByRole("link", { name: new RegExp(project) }).click();
  const drive = new FakeDrive();
  drive.put("theirs.jpg", Buffer.from("theirs"));
  drive.put("Finished/done.jpg", Buffer.from("done"));
  drive.locked.add("theirs.jpg");
  for (const page of [mine, theirs]) await drive.serve(page.context());

  await mine.reload();
  const files = mine.getByRole("list", { name: "Its files" });
  await expect(files.getByRole("listitem")).toHaveCount(2);
  await expect(
    mine.getByRole("button", { name: "Delete theirs.jpg" }),
  ).toBeDisabled();
  await mine.getByLabel("Files to add").setInputFiles([
    { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("a") },
    { name: "theirs.jpg", mimeType: "image/jpeg", buffer: Buffer.from("b") },
  ]);
  await expect(files.getByRole("listitem")).toHaveCount(4);
  // Nothing takes the place of what someone else added.
  await expect(files).toContainText("theirs (2).jpg");
  const [saved] = await Promise.all([
    mine.waitForEvent("download"),
    mine.getByRole("button", { name: "Download a.jpg" }).click(),
  ]);
  expect(saved.suggestedFilename()).toBe("a.jpg");
  await mine.getByRole("button", { name: "Delete a.jpg" }).click();
  await mine
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(files.getByRole("listitem")).toHaveCount(3);

  await files.getByRole("link", { name: "Finished" }).click();
  await expect(files).toContainText("done.jpg");
  await mine.reload();
  await expect(files).toContainText("done.jpg");
  await mine.getByRole("link", { name: "All files" }).click();
  await expect(files).toContainText("Finished");

  await theirs.reload();
  await expect(theirs.getByRole("list", { name: "Its files" })).toContainText(
    "theirs (2).jpg",
  );
});
