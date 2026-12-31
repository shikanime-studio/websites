import { expect, test } from "@playwright/test";
import { newNames } from "../testings/new-files";
import {
  act,
  makeFolder,
  openFiles,
  openFolder,
  signInWithRoom,
} from "../testings/people";

/** What is open over a folder is in the address of the page. */

test.beforeEach(async ({ context, page, baseURL }) => {
  // They come first, while the dev server still compiles the app.
  test.slow();
  await signInWithRoom(context, baseURL);
  await openFiles(page);
});

for (const [action, title, param] of [
  ["Rename", "Rename", "rename"],
  ["Move to", "Move", "move"],
] as const) {
  test(`"${action}" is still open after a refresh, and going back closes it`, async ({
    page,
  }) => {
    const [outer = "", inner = ""] = await newNames(2);
    await makeFolder(page, outer);
    await openFolder(page, outer);
    await makeFolder(page, inner);
    const closed = page.url();
    await act(page, inner, action);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(title);
    await expect(dialog).toContainText(inner);
    await expect(page).toHaveURL(new RegExp(`[?]${param}=`));
    // The address is told to servers, so it has no name in it.
    expect(decodeURIComponent(page.url())).not.toContain(inner);

    await page.reload();
    await expect(dialog).toContainText(inner);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(closed);
    await expect(page.getByRole("heading", { name: outer })).toBeVisible();
  });
}

test("a folder can be made after a refresh, and the window is then gone", async ({
  page,
}) => {
  const [name = ""] = await newNames(1);
  await page.getByRole("button", { name: "New folder" }).click();
  await expect(page).toHaveURL(/\?new=folder$/);
  await page.reload();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("an address of what is gone opens the folder without a window", async ({
  page,
}) => {
  await page.goto(`/?rename=${crypto.randomUUID()}&new=nothing&move=`);
  await expect(
    page.getByRole("heading", { name: "Your files", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
