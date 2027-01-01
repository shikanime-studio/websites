import type { Page } from "@playwright/test";
import type { FolderFile } from "../testings/folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  enterLibrary,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  openPanel,
  tick,
} from "../testings/folder";

/** What photos say of themselves, read and changed in Info. */

const shot = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");

const word = fc.stringMatching(/^[A-Z][a-zé夢]{2,12}$/);
const degrees = (most: number) =>
  fc.integer({ min: -most * 1e4, max: most * 1e4 }).map((parts) => parts / 1e4);
const place = fc.tuple(degrees(89), degrees(179));

const value = (page: Page, label: string) =>
  page.getByRole("button", { name: new RegExp(`^${label}: `) });
const saying = (page: Page, label: string, text: string) =>
  page.getByRole("button", { name: `${label}: ${text}`, exact: true });

/** Types it where it stands, and waits until it is in the file. */
async function say(page: Page, label: string, typed: string, shown = typed) {
  await value(page, label).click();
  const field = page.getByLabel(label, { exact: true });
  await expect(field).toBeFocused();
  await field.fill(typed);
  await field.press("Enter");
  await expect(saying(page, label, shown)).toBeVisible();
  await expect(page.getByLabel("Writing into the file")).toHaveCount(0);
}

const onDisk = async (page: Page, name: string) => {
  const bytes = await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("shoot");
    const handle = await folder.getFileHandle(name).catch(() => null);
    if (!handle) return null;
    return [...(await (await handle.getFile()).bytes())];
  }, name);
  return bytes && Buffer.from(bytes);
};

/** A photo that has no room for words of its own. */
const drawn = async (page: Page, name: string): Promise<FolderFile> => {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: 320, height: 200 });
    canvas.getContext("2d")!.fillRect(0, 0, 200, 100);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  return { name, bytes: Buffer.from(base64, "base64") };
};

test("a photo says what was typed, also to who opens it again", async ({
  page,
}) => {
  await openFolder(page, [shot]);
  await openPanel(page, "Info");
  const [title, city] = await generated("words", fc.tuple(word, word));
  const [north, east] = await generated("place", place);
  await say(page, "Title", title);
  await say(page, "City", city);
  await say(
    page,
    "Location",
    `https://www.openstreetmap.org/#map=12/${north}/${east}`,
    `${north}, ${east}`,
  );
  await expect(page.getByRole("link", { name: "Map" })).toHaveAttribute(
    "href",
    new RegExp(`mlat=${north}&mlon=${east}`),
  );
  // In the photo itself, and in nothing beside it.
  const bytes = await onDisk(page, shot.name);
  expect(bytes?.includes(Buffer.from(title))).toBe(true);
  expect(await onDisk(page, "_DSC0385.fade.tif")).toBeNull();

  await page.reload();
  await openPanel(page, "Info");
  await expect(saying(page, "Title", title)).toBeVisible();
  await expect(saying(page, "City", city)).toBeVisible();
  await expect(saying(page, "Location", `${north}, ${east}`)).toBeVisible();

  await say(page, "Location", "", "None");
  await expect(page.getByRole("link", { name: "Map" })).toHaveCount(0);
});

test("what is no place is told, and changes nothing", async ({ page }) => {
  await openFolder(page, [shot]);
  await openPanel(page, "Info");
  const before = await onDisk(page, shot.name);
  await value(page, "Location").click();
  const field = page.getByLabel("Location", { exact: true });
  await field.fill(await generated("words", word));
  await field.press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("That is not a place Fade knows."),
  ).toBeVisible();
  await expect(saying(page, "Location", "None")).toBeVisible();
  expect(await onDisk(page, shot.name)).toEqual(before);
});

test("a photo that can't hold it has it in the file beside it", async ({
  page,
}) => {
  await page.goto("/");
  const png = await drawn(page, "drawn.png");
  await openFolder(page, [png]);
  await openPanel(page, "Info");
  const title = await generated("words", word);
  await say(page, "Title", title);
  expect(await onDisk(page, png.name)).toEqual(Buffer.from(png.bytes));
  const beside = await onDisk(page, "drawn.fade.tif");
  expect(beside?.includes(Buffer.from(title))).toBe(true);
  await page.reload();
  await openPanel(page, "Info");
  await expect(saying(page, "Title", title)).toBeVisible();
});

test("what is typed goes to all photos that are chosen", async ({ page }) => {
  await openFolder(page, [shot, other]);
  await enterLibrary(page, "Info");
  await tick(page, shot.name);
  await tick(page, other.name);
  const [author, first] = await generated("words", fc.tuple(word, word));
  await say(page, "Author", author);
  await say(page, "Keywords", `${first}, ${author}`);
  for (const { name } of [shot, other]) {
    const bytes = await onDisk(page, name);
    expect(bytes?.includes(Buffer.from(author))).toBe(true);
    expect(bytes?.includes(Buffer.from(first))).toBe(true);
  }
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    ...{ hasTouch: true, isMobile: true },
  });

  test("a tap changes what a photo says", async ({ page }) => {
    await openFolder(page, [shot]);
    await openOnPhone(page, "Library");
    await openDetails(page);
    await say(page, "Description", await generated("words", word));
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(320);
  });
});
