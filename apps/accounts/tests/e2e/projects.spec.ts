import type { Browser, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { checkAddress, DRIVE_OWNER, NAME, signIn } from "./people";

/**
 * A project from its first day to its last, in Accounts and in Transfert, for
 * its owner and for who is invited. Everything is real but Google.
 */

const transfert = "http://localhost:5173";
const phone = { width: 390, height: 844 };

/** Another story each time: who is in it, and what they send. */
const story = fc.record({
  words: fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{3,10}$/), {
    minLength: 3,
    maxLength: 3,
  }),
  contents: fc.string({ minLength: 1 }),
});

test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

/** Someone in a browser of their own, who is signed in to Accounts. */
async function person(
  browser: Browser,
  who: { name?: string; email?: string },
  viewport?: { width: number; height: number },
) {
  const context = await ownBrowser(browser, viewport ? { viewport } : {});
  // The tests are not to depend on Google, nor to ask it anything.
  await context.route("https://accounts.google.com/**", (route) =>
    route.abort(),
  );
  const page = await context.newPage();
  const { email } = await signIn(page, who);
  await checkAddress(email);
  return { page, email };
}

/** Signs in to Transfert with the prompt that knows who it is. */
async function enter(page: Page, name: string) {
  const prompt = page.frameLocator("iframe[title='Sign in']");
  await prompt
    .getByRole("button", { name: `Continue as ${name}` })
    .click({ timeout: 30_000 });
  await expect(
    page.getByRole("banner").getByRole("button", { name }),
  ).toBeVisible();
}

/** Lets Transfert see the projects, on the page of Accounts that asks. */
async function connect(page: Page) {
  await page.getByRole("button", { name: "Show my projects" }).click();
  await expect(
    page.getByRole("heading", { name: "Allow access?" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("See the projects you are in")).toBeVisible();
  await expect(async () => {
    await page
      .getByRole("button", { name: "Allow", exact: true })
      .click({ timeout: 2000 });
  }).toPass();
  await page.waitForURL(`${transfert}/**`);
}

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
  const { words = [], contents = "" } = drawn ?? {};
  const [title = "", renamed = "", guestName = ""] = words;
  const owner = await person(browser, { email: DRIVE_OWNER });
  const guest = await person(browser, { name: guestName }, phone);
  const files = (page: Page) =>
    page.getByRole("list", { name: "Files" }).getByRole("listitem");

  await test.step("the owner makes it and invites someone", async () => {
    const { page } = owner;
    await page.goto("/settings/projects", { waitUntil: "networkidle" });
    await page.getByLabel("Name of the project").fill(title);
    await page.getByRole("button", { name: "Make a project" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    const email = page.getByLabel("Email address");
    await email.fill("nobody");
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "This is not an email address.",
    );
    await email.fill(guest.email.toUpperCase());
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(
      page.getByRole("list", { name: "Invited" }).getByText(guest.email),
    ).toBeVisible();
  });

  await test.step("the guest finds the invitation and joins", async () => {
    const { page } = guest;
    await page.goto("/settings/projects", { waitUntil: "networkidle" });
    await expect(page.getByText(`invites you to ${title}`)).toBeVisible();
    await fitsThePhone(page);
    await page.getByRole("button", { name: "Join" }).click();
    await page
      .getByRole("list", { name: "Projects" })
      .getByRole("link", { name: title })
      .click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeDisabled();
    await expect(page.getByLabel("Name of the project")).toBeDisabled();
    await fitsThePhone(page);
  });

  await test.step("the owner opens Transfert, where it has a folder", async () => {
    const { page } = owner;
    await page.goto(transfert);
    await enter(page, NAME);
    await page.goto(`${transfert}/drive`);
    await expect(
      page.getByRole("heading", { name: "Your files" }),
    ).toBeVisible();
    const projects = page.getByRole("list", { name: "Projects" });
    const ask = page.getByRole("button", { name: "Show my projects" });
    await expect(projects.or(ask)).toBeVisible();
    // The owner is the same each time, and may have allowed it before.
    if (await ask.isVisible()) await connect(page);
    await projects.getByRole("link", { name: title }).click();
    await expect(page.getByText("Nothing here yet")).toBeVisible();
  });

  await test.step("the guest opens its folder and adds a file", async () => {
    const { page } = guest;
    await page.getByRole("link", { name: "Open in Transfert" }).click();
    await page.waitForURL(`${transfert}/projects/**`);
    await enter(page, guestName);
    await page.reload();
    await connect(page);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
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
    const fade = "http://localhost:3000/projects";
    await page.goto(`${transfert}/projects?from=${encodeURIComponent(fade)}`);
    await expect(shared).toBeVisible();
    await expect(back).toHaveAttribute("href", fade);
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
    await owner.page.goto("/settings/projects", { waitUntil: "networkidle" });
    await owner.page.getByRole("link", { name: title }).click();
    await owner.page
      .getByRole("combobox", { name: `What ${guestName} may do` })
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
      .getByRole("button", { name: `Remove ${guestName}` })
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
    await expect(page).toHaveURL(/\/settings\/projects$/);
    await expect(page.getByRole("link", { name: renamed })).toHaveCount(0);
  });
});
