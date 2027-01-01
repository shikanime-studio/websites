import type { Page } from "@playwright/test";
import type { FolderFile } from "../testings/folder";
import { Buffer } from "node:buffer";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { buildArw } from "@shikanime-studio/images/testings/arw";
import * as fc from "fast-check";
import {
  choose,
  enter,
  enterLibrary,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  openPanel,
  photo,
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

/** A RAW, which nothing may write into. */
const [width, height] = [128, 96];
const raw: FolderFile = {
  name: "shot.ARW",
  bytes: buildArw({
    ...{ width, height, storage: "uncompressed", jpegs: [other.bytes] },
    data: new Uint16Array(width * height).fill(2000),
  }),
};

/** A picture of the browser, which says nothing of itself. */
const drawn = async (
  page: Page,
  name: string,
  type: "png" | "webp",
): Promise<FolderFile> => {
  const base64 = await page.evaluate((type) => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: 320, height: 200 });
    canvas.getContext("2d")!.fillRect(0, 0, 200, 100);
    return canvas.toDataURL(`image/${type}`).split(",")[1]!;
  }, type);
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

for (const type of ["png", "webp"] as const) {
  test(`a ${type} says it in itself, and still shows`, async ({ page }) => {
    await page.goto("/");
    const name = `drawn.${type}`;
    await openFolder(page, [await drawn(page, name, type)]);
    await openPanel(page, "Info");
    const title = await generated("words", word);
    await say(page, "Title", title);
    const bytes = await onDisk(page, name);
    expect(bytes?.includes(Buffer.from(title))).toBe(true);
    expect(await onDisk(page, "drawn.fade.tif")).toBeNull();
    await page.reload();
    await openPanel(page, "Info");
    await expect(saying(page, "Title", title)).toBeVisible();
    await expect(photo(page, name)).toBeVisible();
  });
}

test("a RAW stays as it is, and has it in the file beside it", async ({
  page,
}) => {
  await openFolder(page, [raw]);
  await openPanel(page, "Info");
  const title = await generated("words", word);
  await say(page, "Title", title);
  expect(await onDisk(page, raw.name)).toEqual(Buffer.from(raw.bytes));
  const beside = await onDisk(page, "shot.fade.tif");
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

/** The file that Export gives in `format`, as it is on the disk then. */
async function exported(page: Page, format: string) {
  await choose(page, "Format", format);
  const tools = page.getByRole("group", { name: "Export tools" });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    tools.getByRole("button", { name: "This device" }).click(),
  ]);
  return readFile(await file.path());
}

for (const inside of [true, false]) {
  const held = inside ? "in the photo" : "beside the photo";
  test(`an export says what is ${held}, and where only if asked`, async ({
    page,
  }) => {
    await page.goto("/");
    await openFolder(page, [inside ? shot : raw]);
    // A browser without a picker downloads the file.
    await page.evaluate(() => {
      Reflect.deleteProperty(window, "showSaveFilePicker");
      Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
    });
    await openPanel(page, "Info");
    const [title, author] = await generated("words", fc.tuple(word, word));
    const [north, east] = await generated("place", place);
    await say(page, "Title", title);
    await say(page, "Author", author);
    await say(page, "Location", `${north}, ${east}`);

    await enter(page, "Export");
    const more = page.getByRole("button", { name: "More options" });
    await more.click();
    for (const format of ["JPEG", "PNG", "WebP"]) {
      await choose(page, "Metadata", "All but location");
      const quiet = await exported(page, format);
      expect(quiet.includes(Buffer.from(title))).toBe(true);
      expect(quiet.includes(Buffer.from(author))).toBe(true);
      expect(quiet.includes("GPSLatitude")).toBe(false);

      await choose(page, "Metadata", "All with location");
      const told = await exported(page, format);
      expect(told.includes(Buffer.from(title))).toBe(true);
      expect(told.includes("GPSLatitude")).toBe(true);

      await choose(page, "Metadata", "Only author, copyright");
      const signed = await exported(page, format);
      expect(signed.includes(Buffer.from(title))).toBe(false);
      expect(signed.includes(Buffer.from(author))).toBe(true);
      expect(signed.includes("GPSLatitude")).toBe(false);

      await choose(page, "Metadata", "None");
      const mute = await exported(page, format);
      expect(mute.includes(Buffer.from(author))).toBe(false);
    }
  });
}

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
