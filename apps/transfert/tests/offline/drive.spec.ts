import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { troubleWith } from "@shikanime-studio/config/attention";
import { generated } from "@shikanime-studio/config/generated";
import { goOffline, visit } from "@shikanime-studio/config/offline-tests";
import { limits } from "@shikanime-studio/flags/plans";
import * as fc from "fast-check";
import { driveOwner, run } from "./people";

/** The drive without a connection. There is one owner, so one at a time. */
test.describe.configure({ mode: "serial" });

const newFiles = async (count: number) => {
  const files = await generated(
    "The files",
    fc.uniqueArray(
      fc.record({
        name: fc.stringMatching(/^[a-z]{4,10}\.txt$/),
        text: fc.stringMatching(/^\w{10,40}$/),
      }),
      { minLength: count, maxLength: count, selector: ({ name }) => name },
    ),
  );
  return files.map(({ name, text }) => ({
    ...{ name, text, mimeType: "text/plain" },
    buffer: Buffer.from(text),
  }));
};
type Files = Awaited<ReturnType<typeof newFiles>>;

const add = (page: Page, files: Files) =>
  page
    .getByLabel("Files to add")
    .setInputFiles(
      files.map(({ name, mimeType, buffer }) => ({ name, mimeType, buffer })),
    );
const filesIn = (page: Page) =>
  page.getByRole("list", { name: "Files" }).getByRole("listitem");
const waitingIn = (page: Page) =>
  page.getByRole("region", { name: "Not in the drive yet" });
const act = async (page: Page, name: string, action: string) => {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
};
const makeFolder = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("link", { name })).toBeVisible();
};
const isWide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
const newName = () =>
  generated("The folder", fc.stringMatching(/^[A-Z][a-z]{5,12}$/));

/** Opens the drive with a connection, and waits until it can do without. */
async function openDrive(page: Page) {
  await visit(page, "/drive");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
}

for (const width of [320, 1280]) {
  test(`what is added without a connection gets to the drive later, in a window of ${String(width)}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await driveOwner(context);
    const files = await newFiles(3);
    const folder = await newName();
    await openDrive(page);

    await goOffline(context);
    await makeFolder(page, folder);
    await page.getByRole("link", { name: folder }).click();
    await expect(page.getByRole("heading", { name: folder })).toBeVisible();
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
    await tab.goto("/drive");
    await expect(waitingIn(tab)).toContainText(`${folder} · 4 items`);
    await tab.getByRole("link", { name: folder }).click();
    await expect(filesIn(tab)).toHaveCount(files.length);
    const [first, second] = files;
    if (!first || !second) throw new Error("There are too few files.");
    await tab.getByRole("button", { name: `Preview ${first.name}` }).click();
    await expect(
      tab.getByRole("dialog").getByText(first.text, { exact: true }),
    ).toBeVisible();
    await tab.goBack();
    // One that is not there yet can be deleted without the drive.
    await act(tab, second.name, "Delete");
    await tab.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(filesIn(tab)).toHaveCount(files.length - 1);

    await context.setOffline(false);
    await expect(waitingIn(tab)).toHaveCount(0);
    await expect(tab.getByText("Waiting to be sent")).toHaveCount(0);
    const download = tab.waitForEvent("download");
    await act(tab, first.name, "Download");
    expect((await download).suggestedFilename()).toBe(first.name);

    // Another browser knows only what the drive has.
    const cookies = await context.cookies();
    const other = await context.browser()?.newContext();
    if (!other) throw new Error("There is no browser.");
    await other.addCookies(cookies);
    const elsewhere = await other.newPage();
    await elsewhere.goto("/drive");
    await elsewhere.getByRole("link", { name: folder }).click();
    await expect(filesIn(elsewhere)).toHaveCount(files.length - 1);
    await elsewhere
      .getByRole("button", { name: `Preview ${first.name}` })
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
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await driveOwner(context);
  const files = await newFiles(2);
  const [kept, left] = files;
  if (!kept || !left) throw new Error("There are too few files.");
  await openDrive(page);
  await add(page, files);
  await expect(filesIn(page)).toHaveCount(2);
  await expect(page.getByText("Waiting to be sent")).toHaveCount(0);
  await act(page, kept.name, "Keep on this device");
  await expect(page.getByText("On this device", { exact: true })).toHaveCount(
    1,
  );

  await goOffline(context);
  await page.reload();
  await expect(filesIn(page)).toHaveCount(2);
  await expect(page.getByText("On this device", { exact: true })).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: `Preview ${kept.name}` }).click();
  await expect(
    page.getByRole("dialog").getByText(kept.text, { exact: true }),
  ).toBeVisible();
  await page.goBack();
  // What needs the drive is greyed, not gone.
  await page.getByRole("button", { name: `Actions for ${left.name}` }).click();
  for (const name of ["Download", "Keep on this device", "Delete"]) {
    await expect(page.getByRole("menuitem", { name })).toBeDisabled();
  }
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await act(page, kept.name, "Download");
  expect((await download).suggestedFilename()).toBe(kept.name);
  await act(page, kept.name, "Remove from this device");
  await expect(page.getByText("On this device", { exact: true })).toHaveCount(
    0,
  );
});

test("what waits is not sent to who signs in next, and goes with signing out", async ({
  context,
  page,
}) => {
  const { id } = await driveOwner(context);
  const [file] = await newFiles(1);
  if (!file) throw new Error("There is no file.");
  await openDrive(page);
  await goOffline(context);
  await add(page, [file]);
  await expect(waitingIn(page)).toBeVisible();
  const before = await context.cookies();

  // Someone else has the drive now, in the same browser.
  await driveOwner(context);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await expect(waitingIn(page)).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByText("Nothing here yet")).toBeVisible();

  // The first one still has it, and is told when the drive says no.
  await context.addCookies(before);
  await page.reload();
  const refused = await troubleWith(page, "The server refused this change.");
  await expect(refused).toContainText(file.name);
  await page.goto("/");
  await page.getByRole("button", { name: `Person ${id.slice(0, 8)}` }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign in" }).first(),
  ).toBeVisible();
  const left = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const names: string[] = [];
    for await (const name of root.keys()) names.push(name);
    return names;
  });
  expect(left.filter((name) => name.includes(id))).toEqual([]);
});

test("what the drive has no room for can be given up", async ({
  context,
  page,
}) => {
  const { id } = await driveOwner(context);
  const [file] = await newFiles(1);
  if (!file) throw new Error("There is no file.");
  await openDrive(page);
  await goOffline(context);
  await add(page, [file]);
  await expect(waitingIn(page)).toBeVisible();
  // They filled it from another device.
  run(
    `insert into drive_entry (id, user_id, folder, kind, name, size, revision, modified_at)
       values ('${id}', '${id}', 'root', 'file', 'large', ${String(limits.driveBytes.studio)}, '${id}', 0);`,
  );
  await context.setOffline(false);
  const refused = await troubleWith(page, "The server refused this change.");
  await expect(refused).toContainText("not enough room left in the drive");
  await refused.getByRole("button", { name: "Discard" }).click();
  await expect(waitingIn(page)).toHaveCount(0);
  await expect(filesIn(page).getByText(file.name)).toHaveCount(0);
  // It takes room from everyone.
  run(`delete from drive_entry where id = '${id}';`);
});
