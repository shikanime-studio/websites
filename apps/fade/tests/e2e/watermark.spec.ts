import type { Page } from "@playwright/test";
import type { Pixel } from "../testings/chart";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { readLayers } from "@shikanime-studio/images/testings/photoshop";
import { readTiff } from "@shikanime-studio/images/testings/tiff";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import {
  backToPhotos,
  choose,
  chooseFile,
  enter,
  openFolder,
  openOnPhone,
  openPanel,
  openPlugins,
} from "../testings/folder";

/** The watermark that exported photos get. */

const Photo = { name: "a.bmp", width: 480, height: 320 };
const level = fc.integer({ min: 20, max: 235 });
const color = fc.tuple(level, level, level);

const flat = (name: string, width: number, height: number, of: Pixel) =>
  bitmapFile(name, width, height, () => of);

/** Without a picker, a file is downloaded. */
const forgetPicker = (page: Page) =>
  page.evaluate(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
  });

/** A TIFF of the photo, in which every number can be read. */
async function exportTiff(page: Page) {
  await openPanel(page, "Export");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "This device" }).click(),
  ]);
  const bytes = await readFile(await file.path());
  return readTiff(new Blob([new Uint8Array(bytes)]));
}

type Tiff = Awaited<ReturnType<typeof exportTiff>>;

/** Red, green and blue of a pixel, of 255 each. */
const colorAt = ({ bytes, width, channels }: Tiff, x: number, y: number) => {
  const view = new DataView(bytes.buffer);
  return [0, 1, 2].map(
    (channel) =>
      view.getUint16(((y * width + x) * channels + channel) * 2) / 257,
  );
};

/** Where the file is not as the photo was, in shares of its sides. */
function changedArea(file: Tiff, before: Pixel) {
  const { width, height } = file;
  const [xs, ys]: [number[], number[]] = [[], []];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isSame = colorAt(file, x, y).every(
        (value, i) => Math.abs(value - before[i]!) < 2,
      );
      if (isSame) continue;
      xs.push(x);
      ys.push(y);
    }
  }
  if (xs.length === 0) return null;
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return {
    ...{ left: left / width, top: top / height },
    width: (Math.max(...xs) + 1 - left) / width,
    height: (Math.max(...ys) + 1 - top) / height,
  };
}

const onPhoto = (page: Page) =>
  page.getByRole("img", { name: "The watermark on the photo" });

/** The same of what is on the screen. */
async function shownArea(page: Page) {
  const mark = (await onPhoto(page).boundingBox())!;
  const photo = (await page
    .getByRole("img", { name: Photo.name })
    .first()
    .boundingBox())!;
  return {
    left: (mark.x - photo.x) / photo.width,
    top: (mark.y - photo.y) / photo.height,
    width: mark.width / photo.width,
    height: mark.height / photo.height,
  };
}

const expectSame = (
  a: Record<string, number>,
  b: Record<string, number>,
  within = 0.015,
) => {
  for (const [side, value] of Object.entries(a)) {
    expect(Math.abs(value - b[side]!), side).toBeLessThan(within);
  }
};

const kind = (page: Page, name: string) =>
  page
    .getByRole("radiogroup", { name: "Watermark", exact: true })
    .getByRole("radio", { name, exact: true });

test("a logo is in the file where it is on the screen, and can be dragged", async ({
  page,
}) => {
  const [paper, ink] = await generated(
    "a photo and a logo that one can tell apart",
    fc
      .tuple(color, color)
      .filter(([a, b]) => a.every((v, i) => Math.abs(v - b[i]!) > 40)),
  );
  await openFolder(page, [flat(Photo.name, Photo.width, Photo.height, paper)]);
  await forgetPicker(page);
  await enter(page, "Export");
  await choose(page, "Format", "TIFF");
  expect(changedArea(await exportTiff(page), paper)).toBeNull();

  await openPanel(page, "Watermark");
  await expect(onPhoto(page)).toHaveCount(0);
  await kind(page, "Logo").click();
  // No photo leaves without the logo that someone wants.
  await openPanel(page, "Export");
  await page.getByRole("button", { name: "This device" }).click();
  await expect(page.getByText("has no logo yet")).toBeVisible();
  await openPanel(page, "Watermark");
  await chooseFile(page, "Choose a picture", flat("logo.bmp", 120, 60, ink));
  await expect(onPhoto(page)).toBeVisible();
  // A step has one of that name as well.
  const mark = page.getByRole("region", { name: "Watermark", exact: true });
  await mark.getByRole("slider", { name: "Opacity" }).press("End");

  const corner = await shownArea(page);
  expect(corner.left).toBeGreaterThan(0.5);
  expect(corner.top).toBeGreaterThan(0.5);
  const file = await exportTiff(page);
  expectSame(changedArea(file, paper)!, corner);
  const middle = colorAt(
    file,
    Math.floor((corner.left + corner.width / 2) * file.width),
    Math.floor((corner.top + corner.height / 2) * file.height),
  );
  middle.forEach((value, i) =>
    expect(Math.abs(value - ink[i]!)).toBeLessThan(2),
  );

  // Dragged on the photo, to the opposite corner.
  const box = (await onPhoto(page).boundingBox())!;
  const photo = (await page
    .getByRole("img", { name: Photo.name })
    .first()
    .boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(photo.x + 20, photo.y + 20, { steps: 5 });
  await page.mouse.up();
  await openPanel(page, "Watermark");
  await expect(page.getByRole("radio", { name: "Top left" })).toBeChecked();
  const moved = await shownArea(page);
  expect(moved.left).toBeLessThan(0.1);
  expectSame(changedArea(await exportTiff(page), paper)!, moved);

  // In a file with layers it is one of them, which can be hidden.
  await page.getByRole("switch", { name: "Layers" }).click();
  const layered = await exportTiff(page);
  const { layers } = await readLayers(layered.bytesOf(37724));
  expect(layers.at(-1)!.name).toBe("Watermark");
  expect(layers.at(-2)!.name).not.toBe("Watermark");
});

test("a text is remembered, and gone when the module is switched off", async ({
  page,
}) => {
  const [paper, text] = await generated(
    "a dark photo and a name",
    fc.tuple(
      fc.constantFrom<Pixel>([30, 40, 50], [60, 30, 20]),
      fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
    ),
  );
  await openFolder(page, [flat(Photo.name, Photo.width, Photo.height, paper)]);
  await enter(page, "Export");
  await choose(page, "Format", "TIFF");
  await openPanel(page, "Watermark");
  await kind(page, "Text").click();
  const field = page.getByRole("textbox", { name: "Text" });
  // Something to see at once.
  await expect(field).toHaveValue(/^© ./);
  await expect(onPhoto(page)).toBeVisible();
  await field.fill(text);
  await page.getByRole("radio", { name: "Top center" }).check();

  await page.reload();
  await forgetPicker(page);
  await openPanel(page, "Watermark");
  await expect(field).toHaveValue(text);
  await expect(onPhoto(page)).toBeVisible();
  const area = changedArea(await exportTiff(page), paper)!;
  expect(area.top).toBeLessThan(0.1);
  expect(Math.abs(area.left + area.width / 2 - 0.5)).toBeLessThan(0.03);

  await openPlugins(page);
  await page.getByRole("switch", { name: "Watermark" }).click();
  await backToPhotos(page).click();
  await enter(page, "Export");
  await expect(page.getByRole("button", { name: "This device" })).toBeEnabled();
  await expect(onPhoto(page)).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Watermark" })).toHaveCount(0);
  await forgetPicker(page);
  expect(changedArea(await exportTiff(page), paper)).toBeNull();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("the watermark has a tab beside Export, under the photo", async ({
    page,
  }) => {
    await openFolder(page, [
      flat(Photo.name, Photo.width, Photo.height, [30, 40, 50]),
    ]);
    await openOnPhone(page, "Export");
    await page.getByRole("tab", { name: "Watermark" }).tap();
    await kind(page, "Text").tap();
    await expect(onPhoto(page)).toBeVisible();
    await page.getByRole("radio", { name: "Top left" }).check();
    expect((await shownArea(page)).left).toBeLessThan(0.1);
  });
});
