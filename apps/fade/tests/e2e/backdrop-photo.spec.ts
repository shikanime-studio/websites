import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { bitmapFile } from "./chart";
import {
  chooseFile,
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  slider,
  versions,
} from "./folder";

/** A photo of one's own behind a figurine, which the model takes for a person. */

const plain = fixture("_DSC0466.JPG");
const { name } = plain;

/** Red on the left and blue on the right, and much wider than the photo. */
const Red = [200, 40, 40] as const;
const Blue = [40, 40, 200] as const;
const halves = bitmapFile("halves.bmp", 600, 150, (x) =>
  x < 300 ? Red : Blue,
);

/** The wall on both sides, and the dress in front of it. */
const Places = [
  [0.1, 0.1],
  [0.9, 0.1],
  [0.55, 0.52],
] as const;

const near = (a: Color | undefined, b: Color) =>
  a !== undefined && a.every((value, i) => Math.abs(value - b[i]!) < 12);

const wall = async (page: Page) => {
  const [left, right] = await colorsAt(page, name, Places);
  return [near(left, Red), near(right, Blue), near(right, Red)];
};
const Whole = [true, true, false];

const choose = (page: Page, button: string, file = halves) =>
  chooseFile(page, button, file);

const openPhotoTab = (page: Page) =>
  page.getByRole("radio", { name: "Photo", exact: true }).click();

async function addBackdrop(page: Page) {
  await openFolder(page, [plain], "/?workspace=effects");
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page.getByRole("menuitem", { name: "Change the backdrop" }).click();
  await openPhotoTab(page);
}

test("a photo of one's own is the backdrop, where it is put", async ({
  page,
}) => {
  await addBackdrop(page);
  // There is nothing to move yet.
  await expect(slider(page, "Photo across")).toBeDisabled();
  const [, , dress] = await colorsAt(page, name, Places);

  await choose(page, "Choose a photo");
  await expect.poll(() => wall(page)).toEqual(Whole);
  await expect(
    page.getByRole("img", { name: "The chosen photo" }),
  ).toBeVisible();
  const [, , after] = await colorsAt(page, name, Places);
  expect(near(after, dress!)).toBe(true);

  await test.step("moved to one side, only that is there", async () => {
    await slider(page, "Photo across").press("Home");
    await expect.poll(() => wall(page)).toEqual([true, false, true]);
    await slider(page, "Photo across").press("End");
    await expect.poll(async () => (await wall(page))[1]).toBe(true);
    expect((await wall(page))[0]).toBe(false);
  });

  await test.step("without it, the color is there again", async () => {
    await page.getByRole("button", { name: "Remove the photo" }).click();
    await expect.poll(() => wall(page)).toEqual([false, false, false]);
    await expect(slider(page, "Photo across")).toBeDisabled();
  });
});

test("the backdrop is there after a visit, and its absence is told", async ({
  page,
}) => {
  await addBackdrop(page);
  await choose(page, "Choose a photo");
  await expect.poll(() => wall(page)).toEqual(Whole);
  await expect(versions(page).first()).toContainText(/Photo|changes/);
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => wall(page)).toEqual(Whole);

  // As on another device, which has the edits alone.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open("fade-pictures");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const change = database.transaction("pictures", "readwrite");
          change.objectStore("pictures").clear();
          change.oncomplete = () => {
            database.close();
            resolve(null);
          };
        };
      }),
  );
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await enter(page, "Export");
  await page.evaluate(() => {
    const showSaveFilePicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getFileHandle("exported.jpg", { create: true });
    };
    Object.assign(window, { showSaveFilePicker });
  });
  const missing = page.getByText("isn't on this device");
  await page.getByRole("button", { name: "Export photo" }).click();
  await expect(missing).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Export" })).toBeHidden();
  await enter(page, "Effects");
  await page.getByRole("button", { name: "Backdrop 1", exact: true }).click();
  await openPhotoTab(page);
  await expect(missing).toBeVisible();
  await choose(page, "Choose another");
  // People are looked for again after the visit, which takes long on some.
  await expect.poll(() => wall(page), { timeout: 120_000 }).toEqual(Whole);
  await expect(missing).toBeHidden();
});

test("a file that is no photo is refused, and nothing changes", async ({
  page,
}) => {
  await addBackdrop(page);
  const before = await versions(page).count();
  const bytes = Buffer.from("This is a letter.");
  await choose(page, "Choose a photo", { name: "letter.png", bytes });
  await expect(page.getByRole("alert")).toContainText("can't be used");
  await expect(slider(page, "Photo across")).toBeDisabled();
  expect(await versions(page).count()).toBeLessThanOrEqual(before + 1);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a photo is chosen with a thumb", async ({ page }) => {
    await openFolder(page, [plain], "/?workspace=effects");
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page.getByRole("menuitem", { name: "Change the backdrop" }).tap();
    await page.getByRole("radio", { name: "Photo", exact: true }).tap();
    await choose(page, "Choose a photo");
    await expect.poll(() => wall(page)).toEqual(Whole);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
