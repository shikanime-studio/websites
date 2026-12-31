import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { troubleWith } from "@shikanime-studio/config/attention";
import { goOffline, visit } from "@shikanime-studio/config/offline-tests";
import { add, newFiles, newNames } from "../testings/new-files";
import {
  act,
  filesIn,
  filled,
  makeFolder,
  openFolder,
  signInWithRoom,
} from "../testings/people";

/** Folders and files without a connection. */

const waitingIn = (page: Page) =>
  page.getByRole("region", { name: "Not in Boites yet" });
const unsent = (page: Page) => page.getByText("Waiting to be sent");
const isWide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

/** Opens it with a connection, and waits until it can do without. */
async function openFiles(page: Page) {
  await visit(page);
  await expect(page.getByText("Nothing here yet")).toBeVisible();
}

for (const width of [320, 1280]) {
  test(`what is added without a connection gets to Boites later, in a window of ${String(width)}`, async ({
    context,
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInWithRoom(context, baseURL);
    const files = await newFiles(3);
    const [first, second] = files;
    if (!first || !second) throw new Error("There are too few files.");
    const [folder = ""] = await newNames(1);
    await openFiles(page);

    await goOffline(context);
    await makeFolder(page, folder);
    await openFolder(page, folder);
    await add(page, files);
    await expect(filesIn(page)).toHaveCount(files.length);
    await expect(filesIn(page).getByText("Waiting to be sent")).toHaveCount(
      files.length,
    );
    expect(await isWide(page)).toBe(false);

    // They are there after the page was closed, and can be looked at.
    await page.close();
    const tab = await context.newPage();
    await tab.setViewportSize({ width, height: 800 });
    await tab.goto("/");
    await expect(waitingIn(tab)).toContainText(`${folder} · 4 items`);
    await openFolder(tab, folder);
    await expect(filesIn(tab)).toHaveCount(files.length);
    await tab.getByRole("button", { name: `Preview ${first.name}` }).click();
    await expect(
      tab.getByRole("dialog").getByText(first.text, { exact: true }),
    ).toBeVisible();
    await tab.goBack();
    // One that is not there yet can be given up without Boites.
    await act(tab, second.name, "Discard");
    await tab
      .getByRole("alertdialog")
      .getByRole("button", { name: "Discard" })
      .click();
    await expect(filesIn(tab)).toHaveCount(files.length - 1);

    await context.setOffline(false);
    await expect(waitingIn(tab)).toHaveCount(0);
    await expect(unsent(tab)).toHaveCount(0);
    // What waited here can be moved and renamed like any other now.
    await act(tab, first.name, "Rename");
    await tab.getByLabel("Name", { exact: true }).fill("renamed.txt");
    await tab.getByRole("button", { name: "Save" }).click();
    const download = tab.waitForEvent("download");
    await act(tab, "renamed.txt", "Download");
    expect((await download).suggestedFilename()).toBe("renamed.txt");

    // Another browser knows only what Boites has.
    const other = await context.browser()?.newContext();
    if (!other) throw new Error("There is no browser.");
    await other.addCookies(await context.cookies());
    const elsewhere = await other.newPage();
    await elsewhere.goto("/");
    await openFolder(elsewhere, folder);
    await expect(filesIn(elsewhere)).toHaveCount(files.length - 1);
    await elsewhere
      .getByRole("button", { name: "Preview renamed.txt" })
      .click();
    await expect(
      elsewhere.getByRole("dialog").getByText(first.text, { exact: true }),
    ).toBeVisible();
    await other.close();
  });
}

test("a file that was kept opens without a connection, and others don't", async ({
  context,
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInWithRoom(context, baseURL);
  const files = await newFiles(2);
  const [kept, left] = files;
  if (!kept || !left) throw new Error("There are too few files.");
  await openFiles(page);
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(2);
  await expect(unsent(page)).toHaveCount(0);
  await act(page, kept.name, "Keep on this device");
  const here = page.getByText("On this device", { exact: true });
  await expect(here).toHaveCount(1);

  await goOffline(context);
  await page.reload();
  await expect(filesIn(page)).toHaveCount(2);
  await expect(here).toHaveCount(1);
  await page.getByRole("button", { name: `Preview ${kept.name}` }).click();
  await expect(
    page.getByRole("dialog").getByText(kept.text, { exact: true }),
  ).toBeVisible();
  await page.goBack();
  // What needs Boites is greyed, not gone.
  await page.getByRole("button", { name: `Actions for ${left.name}` }).click();
  for (const name of [
    "Download",
    "Keep on this device",
    "Rename",
    "Move to",
    "Move to the bin",
  ]) {
    await expect(
      page.getByRole("menuitem", { name, exact: true }),
    ).toBeDisabled();
  }
  await page.keyboard.press("Escape");
  await act(page, kept.name, "Remove from this device");
  await expect(here).toHaveCount(0);
});

test("the bin still says what is in it, and its keys wait", async ({
  context,
  page,
  baseURL,
}) => {
  await signInWithRoom(context, baseURL);
  await openFiles(page);
  const [folder = ""] = await newNames(1);
  await makeFolder(page, folder);
  await act(page, folder, "Move to the bin");
  await page.goto("/bin");
  const deleted = page.getByRole("list", { name: "In the bin" });
  await expect(deleted).toContainText(folder);
  await goOffline(context);
  await page.reload();
  await expect(deleted).toContainText(folder);
  await expect(
    page.getByRole("button", { name: `Put ${folder} back` }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Empty the bin" }),
  ).toBeDisabled();
});

test("what waits is not sent to who signs in next, and goes with signing out", async ({
  context,
  page,
  baseURL,
}) => {
  const { person, name } = await signInWithRoom(context, baseURL);
  const files = await newFiles(1);
  await openFiles(page);
  await goOffline(context);
  await add(page, files);
  await expect(waitingIn(page)).toBeVisible();
  const before = await context.cookies();

  await signInWithRoom(context, baseURL);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await expect(waitingIn(page)).toHaveCount(0);

  // The first one still has it.
  await goOffline(context);
  await context.addCookies(before);
  await filled(person, async () => {
    await context.setOffline(false);
    await page.reload();
    await expect(waitingIn(page)).toContainText(files[0]?.name ?? "");
  });
  await page.getByRole("button", { name }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign in" }).first(),
  ).toBeVisible();
});

test("what there is no room for can be given up", async ({
  context,
  page,
  baseURL,
}) => {
  const { person } = await signInWithRoom(context, baseURL);
  const [file] = await newFiles(1);
  if (!file) throw new Error("There is no file.");
  await openFiles(page);
  await goOffline(context);
  await add(page, [file]);
  await expect(waitingIn(page)).toBeVisible();
  await filled(person, async () => {
    await context.setOffline(false);
    const refused = await troubleWith(page, file.name);
    await expect(refused).toContainText("There is not enough room left.");
    await refused.getByRole("button", { name: "Discard" }).click();
    await expect(waitingIn(page)).toHaveCount(0);
    await expect(filesIn(page).getByText(file.name)).toHaveCount(0);
  });
});
