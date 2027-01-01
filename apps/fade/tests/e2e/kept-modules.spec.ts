import type { Browser, Page } from "@playwright/test";
import type { FakePerson } from "../testings/studio";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { FakeDrive } from "../testings/drive";
import { openModule } from "../testings/live";
import { FakeStudio } from "../testings/studio";

/** What someone added to Fade, on two devices that they are signed in to. */

test.beforeEach(() => {
  test.setTimeout(300_000);
});

const names = fc.uniqueArray(fc.stringMatching(/^[A-Z][a-z]{5,9}$/), {
  ...{ minLength: 3, maxLength: 3 },
});
const me: FakePerson = { id: "me", name: "Me", email: "me@example.com" };

/** Only these are taken along, and not what comes with Fade. */
const added = (page: Page) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem")
    .filter({ hasText: /On this device|Sync/ });
const button = (page: Page, name: string) => page.getByRole("button", { name });
const sync = (page: Page) =>
  page.getByRole("switch", { name: "Sync with Boites" });

/** Has it synced, from its page, which says so once Boites has it. */
async function turnOn(page: Page) {
  await expect(page.getByText("On this device", { exact: true })).toBeVisible();
  await expect(sync(page)).not.toBeChecked();
  await sync(page).click();
  await expect(page.getByText("Synced", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
}

/** A module with a panel, which says nothing but its name. */
const panel = (label: string) => `define({
  id: "trial", label: ${JSON.stringify(label)}, needs: [],
  start: (fade) => fade.show([{ text: ${JSON.stringify(label)} }]),
});`;

/** Adds it from its file, and waits for its page. */
async function add(page: Page, label: string) {
  await openModule(page, panel(label));
  await expect(
    page.getByRole("heading", { name: label, exact: true }),
  ).toBeVisible({ timeout: 60_000 });
}

/** A browser of its own, on the page with all modules. */
async function device(browser: Browser, drive: FakeDrive, isSignedIn = true) {
  const context = await browser.newContext();
  if (isSignedIn) await new FakeStudio().signIn(context, me);
  await drive.serve(context);
  const page = await context.newPage();
  await page.goto("/modules");
  return page;
}

/** Each module has a file of its own, and there is one here. */
function theFile(drive: FakeDrive) {
  const [[path, bytes] = ["", Buffer.of()]] = [...drive.files];
  return { path, text: bytes.toString() };
}

const arrived = (drive: FakeDrive, text: string) =>
  expect.poll(() => theFile(drive).text, { timeout: 30_000 }).toContain(text);

test("what someone syncs is added, changed and deleted on their other device", async ({
  browser,
}) => {
  const [first = "", second = ""] = await generated("Panel", names);
  const drive = new FakeDrive();
  const mine = await device(browser, drive);
  await add(mine, first);
  await turnOn(mine);
  await arrived(drive, first);
  expect(theFile(drive).path).toMatch(/^Fade\/Plugins\/.+\.json$/);

  const theirs = await device(browser, drive);
  await expect(added(theirs)).toHaveCount(1, { timeout: 30_000 });
  await expect(added(theirs)).toContainText(first);

  // It is the same one, so it is synced as before.
  await add(theirs, second);
  await arrived(drive, second);
  await mine.goto("/modules");
  await expect(added(mine)).toContainText(second, { timeout: 30_000 });

  await added(mine).getByRole("link", { name: second, exact: true }).click();
  await button(mine, `Delete ${second}`).click();
  const sure = mine.getByRole("alertdialog");
  await expect(sure).toContainText("Your other devices delete it too.");
  await sure.getByRole("button", { name: `Delete ${second}` }).click();
  await expect
    .poll(() => theFile(drive).text, { timeout: 30_000 })
    .not.toContain(second);
  await theirs.goto("/modules");
  await expect(added(theirs)).toHaveCount(0, { timeout: 30_000 });
});

test("what changed on two devices waits for someone to choose", async ({
  browser,
}) => {
  const [before = "", here = "", there = ""] = await generated("Panel", names);
  const drive = new FakeDrive();
  const page = await device(browser, drive);
  await add(page, before);
  await turnOn(page);
  await arrived(drive, before);

  drive.isReachable = false;
  await add(page, here);
  const { path, text } = theFile(drive);
  drive.replace(path, Buffer.from(text.replaceAll(before, there)));
  drive.isReachable = true;
  await page.reload();
  await expect(
    page.getByText(`You changed ${here} here and on another device.`),
  ).toBeVisible({ timeout: 30_000 });
  expect(theFile(drive).text).toContain(there);
  await button(page, `Take the other version of ${here}`).click();
  await expect(
    page.getByRole("heading", { name: there, exact: true }),
  ).toBeVisible();
  await expect(button(page, "Keep this version")).toHaveCount(0);
});

test("a module is on this device until someone syncs it", async ({
  browser,
}) => {
  const [label = ""] = await generated("Panel", names);
  const drive = new FakeDrive();
  const mine = await device(browser, drive);
  await add(mine, label);
  const theirs = await device(browser, drive);
  await mine.goto("/modules");
  await expect(added(mine)).toContainText("On this device");
  await expect(added(theirs)).toHaveCount(0);
  expect(drive.files.size).toBe(0);

  await added(mine).getByRole("link", { name: label, exact: true }).click();
  await turnOn(mine);
  await arrived(drive, label);
  await theirs.reload();
  await expect(added(theirs)).toContainText("Synced", { timeout: 30_000 });

  // From then on each device has its own, and Boites has none.
  await sync(mine).click();
  await expect
    .poll(() => theFile(drive).text, { timeout: 30_000 })
    .not.toContain(label);
  await theirs.reload();
  await expect(added(theirs)).toContainText("On this device", {
    timeout: 30_000,
  });
  await expect(added(theirs)).toContainText(label);
  await mine.goto("/modules");
  await expect(added(mine)).toContainText("On this device");
});

test("who is signed out keeps it on this device, and sees why", async ({
  browser,
}) => {
  const [label = ""] = await generated("Panel", names);
  const drive = new FakeDrive();
  const page = await device(browser, drive, false);
  await add(page, label);
  await expect(page.getByText("On this device", { exact: true })).toBeVisible();
  await expect(sync(page)).toBeDisabled();

  await new FakeStudio().signIn(page.context(), me);
  await drive.serve(page.context());
  await page.reload();
  // Nothing goes there because someone signs in.
  await expect(sync(page)).toBeEnabled({ timeout: 30_000 });
  expect(drive.files.size).toBe(0);
  await turnOn(page);
  await arrived(drive, label);
});
