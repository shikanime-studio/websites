import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { DriveOwner } from "./drive-owner";
import { openMore, whenAlive } from "./people";
import { allow, studioPerson } from "./studio-people";

/**
 * The folder that the people of a sortie share: a project in Accounts, with its
 * files in Transfert. All three are the real apps, run here.
 */

const transfert = developmentSite("transfert");
const fade = developmentSite("fade");
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };

/** Names and contents that no one chose, so that none is special. */
const [names = []] = await fc.sample(
  fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{5,9}$/), {
    minLength: 6,
    maxLength: 6,
  }),
  { numRuns: 1 },
);
const [title = "", hostName = "", guestName = "", picture = "", ...stems] =
  names;
const files = stems.map((stem) => ({
  name: `${stem}.RAF`,
  mimeType: "",
  buffer: randomBytes(2000 + Math.floor(Math.random() * 100_000)),
}));

const panel = (page: Page) => page.getByRole("region", { name: "Files" });
const listed = (page: Page) =>
  panel(page)
    .getByRole("list", { name: "Files in the folder" })
    .getByRole("listitem");

async function fits(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function plan(page: Page): Promise<string> {
  await page.goto("/new");
  await whenAlive(page);
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await page.waitForURL(/\/s\/[0-9a-f]{24}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  return page.url();
}

/** Lets Sorties make projects, and makes one for the sortie on the page. */
async function makeFolder(page: Page) {
  const link = page.url();
  // Before the day, and with nothing in them, files are kept aside.
  await openMore(page);
  await panel(page)
    .getByRole("button", { name: "Allow shared folders" })
    .click();
  await allow(page);
  await expect(page).toHaveURL(`${link}#more`);
  await whenAlive(page);
  await panel(page)
    .getByRole("button", { name: "Keep them in a shared folder" })
    .click();
}

/** Lets Transfert see their projects, and comes back to the sortie. */
async function seeFolder(page: Page) {
  const [link = ""] = page.url().split("#");
  await panel(page).getByRole("link", { name: "Go to Transfert" }).click();
  await page.waitForURL(`${transfert}/projects?from=**`);
  await whenAlive(page);
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();
  await allow(page);
  await page.waitForURL(`${transfert}/projects?from=**`);
  await whenAlive(page);
  await page.getByRole("button", { name: "Show my projects" }).click();
  await allow(page);
  await page.waitForURL(`${transfert}/projects?from=**`);
  await page.getByRole("link", { name: "Go back to Sorties" }).click();
  await expect(page).toHaveURL(link);
}

/** A picture of one color, as a PNG. */
async function drawn(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = `hsl(${String(Math.random() * 360)} 80% 50%)`;
      context.fillRect(0, 0, 32, 32);
    }
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

test("the people of an outing share a folder", async ({ browser }) => {
  test.setTimeout(300_000);
  const { page: host } = await studioPerson(
    browser,
    hostName,
    phone,
    DriveOwner,
  );
  const { page: guest } = await studioPerson(browser, guestName, phone);
  const link = await plan(host);

  await test.step("who has a drive makes it", async () => {
    await makeFolder(host);
    await seeFolder(host);
    await expect(panel(host)).toContainText("No files yet");
    await fits(host);
  });

  await test.step("who joins afterwards is in it, and adds files", async () => {
    await guest.goto(link);
    await expect(guest.getByRole("button", { name: "Join" })).toBeVisible();
    await expect(panel(guest)).toHaveCount(0);
    await whenAlive(guest);
    await guest.getByRole("button", { name: "Join" }).click();
    await seeFolder(guest);
    await expect(panel(guest)).toContainText("No files yet");
    await panel(guest).locator("input[type=file]").setInputFiles(files);
    await expect(listed(guest)).toHaveCount(files.length, { timeout: 60_000 });
    await fits(guest);
  });

  await test.step("the host is told, finds them, and can open Fade", async () => {
    await host.goto(link);
    for (const { name } of files) {
      await expect(listed(host).filter({ hasText: name })).toBeVisible();
    }
    const id = await panel(host)
      .getByRole("link", { name: "Open in Transfert" })
      .getAttribute("href")
      .then((href) => new URL(href ?? "").pathname.split("/").at(-1) ?? "");
    await expect(
      panel(host).getByRole("link", { name: "Open in Fade" }),
    ).toHaveAttribute("href", `${fade}/projects?shared=${id}`);
    await whenAlive(host);
    await host.getByRole("button", { name: "Notifications" }).click();
    await expect(host.getByText("Files ready")).toBeVisible();
  });

  await test.step("finished photos show apart from the files", async () => {
    const [folder] = await Promise.all([
      host.waitForEvent("popup"),
      panel(host).getByRole("link", { name: "Open in Transfert" }).click(),
    ]);
    // As Fade does when it sends them back.
    await whenAlive(folder);
    await folder.getByRole("button", { name: "New folder" }).click();
    await folder.getByLabel("Name").fill("Finished");
    await folder.getByRole("button", { name: "Create" }).click();
    await folder.getByRole("link", { name: "Finished" }).click();
    await expect(
      folder.getByRole("heading", { name: "Finished" }),
    ).toBeVisible();
    await folder.locator("input[type=file]").setInputFiles({
      name: `${picture}.png`,
      mimeType: "image/png",
      buffer: await drawn(folder),
    });
    await expect(folder.getByText(`${picture}.png`)).toBeVisible();

    await guest.reload();
    const photo = guest
      .getByRole("region", { name: "Finished photos" })
      .getByRole("img", { name: picture });
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        photo.evaluate((img) =>
          img instanceof HTMLImageElement ? img.naturalWidth : 0,
        ),
      )
      .toBe(32);
    await expect(listed(guest)).toHaveCount(files.length);
    await fits(guest);
  });
});

test("without a drive, there is a way to one, and back to links", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { page } = await studioPerson(browser, guestName, phone);
  await plan(page);
  await makeFolder(page);
  await seeFolder(page);
  await expect(panel(page)).toContainText("Transfert has no folder");
  await expect(
    panel(page).getByRole("link", { name: "Go to Transfert" }),
  ).toHaveAttribute("href", `${transfert}/drive`);
  await fits(page);
  await whenAlive(page);
  await panel(page)
    .getByRole("button", { name: "Go back to weekly links" })
    .click();
  await expect(panel(page)).toHaveCount(0);
  await openMore(page);
  await expect(
    panel(page).getByRole("button", { name: "Allow sending with Transfert" }),
  ).toBeVisible();
});
