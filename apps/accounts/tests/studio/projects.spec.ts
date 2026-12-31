import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { DriveOwners } from "../testings/drive-owner";
import { person } from "../testings/people";
import {
  files,
  invite,
  joinProject,
  makeProject,
  openFolder,
  openProjects,
  showProjects,
} from "../testings/projects";

/**
 * A project from its first day to its last, in Fade and in Transfert, for its
 * owner and for who is invited. Everything is real but Google.
 */

const transfert = developmentSite("transfert");
const fade = developmentSite("fade");
const phone = { width: 390, height: 844 };

/** Another story each time: what it is called, and what they send. */
const story = fc.record({
  titles: fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{5,10}$/), {
    minLength: 2,
    maxLength: 2,
  }),
  contents: fc.string({ minLength: 1 }),
});

const fitsThePhone = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(phone.width);

const act = async (page: Page, name: string, action: string) => {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  return page.getByRole("menuitem", { name: action });
};

test("a project is made, shared, used in Transfert, and ended", async ({
  browser,
}) => {
  const [drawn] = await fc.sample(story, { numRuns: 1 });
  test.setTimeout(600_000);
  const { titles = [], contents = "" } = drawn ?? {};
  const [title = "", renamed = ""] = titles;
  const email = `guest-${crypto.randomUUID()}@example.com`;
  const owner = await person(browser, { email: DriveOwners.projects });
  const guest = await person(browser, { email, viewport: phone });

  await test.step("the owner makes it and invites someone", async () => {
    const { page } = owner;
    await makeProject(owner, title);
    await invite(owner, "nobody");
    await expect(page.getByRole("alert")).toHaveText(
      "This is not an email address.",
    );
    await invite(owner, email.toUpperCase());
    await expect(
      page.getByRole("list", { name: "Invited" }).getByText(email),
    ).toBeVisible();
  });

  await test.step("the guest finds the invitation and joins", async () => {
    const { page } = guest;
    await joinProject(guest, title);
    await expect(page.getByLabel("Email address")).toBeDisabled();
    await expect(page.getByLabel("Name of the project")).toBeDisabled();
    await fitsThePhone(page);
  });

  await test.step("the owner opens Transfert, where it has a folder", async () => {
    const { page } = owner;
    await showProjects(owner);
    await openFolder(owner, title);
    await expect(page.getByText("Nothing here yet")).toBeVisible();
  });

  await test.step("the guest opens its folder and adds a file", async () => {
    const { page } = guest;
    await showProjects(guest);
    await openFolder(guest, title);
    await expect(page.getByText("Nothing here yet")).toBeVisible();
    await page.getByLabel("Files to add").setInputFiles({
      name: "guest.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(contents),
    });
    await expect(files(page)).toHaveCount(1);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
    await fitsThePhone(page);

    // An app that sent them here gets them back, and no other site does.
    const back = page.getByRole("link", { name: "Go back to" });
    const shared = page
      .getByRole("list", { name: "Projects" })
      .getByRole("link", { name: title });
    const from = `${fade}/projects`;
    await page.goto(`${transfert}/projects?from=${encodeURIComponent(from)}`);
    await expect(shared).toBeVisible();
    await expect(back).toHaveAttribute("href", from);
    await fitsThePhone(page);
    await page.goto(`${transfert}/projects?from=https://example.com/`);
    await expect(shared).toBeVisible();
    await expect(back).toHaveCount(0);
    await shared.click();
    await expect(files(page)).toHaveCount(1);
  });

  await test.step("the owner has it, apart from their own files", async () => {
    const { page } = owner;
    await page.goto(`${transfert}/drive`);
    await expect(page.getByRole("list", { name: "Projects" })).toBeVisible();
    await expect(page.getByText("guest.txt")).toHaveCount(0);
    await page
      .getByRole("list", { name: "Projects" })
      .getByRole("link", { name: title })
      .click();
    await expect(files(page)).toHaveCount(1);
    const download = page.waitForEvent("download");
    await (await act(page, "guest.txt", "Download")).click();
    const stream = await (await download).createReadStream();
    const parts: Buffer[] = [];
    for await (const part of stream) parts.push(Buffer.from(part));
    expect(Buffer.concat(parts).toString()).toBe(
      Buffer.from(contents).toString(),
    );
    await page.getByLabel("Files to add").setInputFiles({
      name: "owner.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(contents),
    });
    await expect(files(page)).toHaveCount(2);
    await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  });

  await test.step("the guest can delete their file, not the owner's", async () => {
    const { page } = guest;
    await page.reload();
    await expect(files(page)).toHaveCount(2);
    await expect(await act(page, "owner.txt", "Delete")).toBeDisabled();
    await page.keyboard.press("Escape");
    await page.getByRole("checkbox", { name: "Choose owner.txt" }).check();
    await expect(
      page.getByRole("button", { name: "Send a link" }),
    ).toBeDisabled();
    await (await act(page, "guest.txt", "Delete")).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(files(page)).toHaveCount(1);
  });

  await test.step("someone who may only look can't add files", async () => {
    await openProjects(owner);
    await owner.page.getByRole("link", { name: title }).click();
    await owner.page
      .getByRole("combobox", { name: `What ${guest.name} may do` })
      .click();
    await owner.page.getByRole("option", { name: "Can look" }).click();
    const name = owner.page.getByLabel("Name of the project");
    await name.fill(renamed);
    await owner.page.getByRole("button", { name: "Rename" }).click();
    await expect(
      owner.page.getByRole("heading", { name: renamed }),
    ).toBeVisible();
    const { page } = guest;
    await page.reload();
    await expect(page.getByRole("heading", { name: renamed })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add files" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "New folder" }),
    ).toBeDisabled();
  });

  await test.step("someone who is removed loses the files", async () => {
    await owner.page
      .getByRole("button", { name: `Remove ${guest.name}` })
      .click();
    await owner.page
      .getByRole("button", { name: "Remove", exact: true })
      .click();
    await expect(
      owner.page.getByRole("list", { name: "People" }).getByRole("listitem"),
    ).toHaveCount(1);
    const { page } = guest;
    await expect(async () => {
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "This project is not open to you" }),
      ).toBeVisible({ timeout: 5000 });
    }).toPass({ timeout: 60_000 });
    await expect(page.getByText("owner.txt")).toHaveCount(0);
  });

  await test.step("the owner deletes it", async () => {
    const { page } = owner;
    await page.getByRole("button", { name: "Delete the project" }).click();
    await page
      .getByRole("dialog")
      .or(page.getByRole("alertdialog"))
      .getByRole("button", { name: "Delete the project" })
      .click();
    await expect(page).toHaveURL(`${fade}/shared`);
    await expect(page.getByRole("link", { name: renamed })).toHaveCount(0);
  });
});
