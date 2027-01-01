import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { bitmapFile, grayRamp } from "../testings/chart";
import { openFolder, photo, press, search } from "../testings/folder";

/** What the scopes tell of a photo of which every pixel is known. */

/** Red at the left, gray in the middle, blue at the right. */
const Bands = [
  [200, 40, 40],
  [120, 120, 120],
  [40, 60, 220],
] as const;
const bands = bitmapFile(
  "bands.bmp",
  240,
  160,
  (x) => Bands[Math.floor(x / 80)]!,
);

const scope = (page: Page, name: string) =>
  page.getByRole("img", { name, exact: true });
const tab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true });

/** The cells of a scope that are lit, from 0 to 1 and from the top left. */
const lit = (page: Page, name: string) =>
  scope(page, name).evaluate((element) => {
    const { width, height } = element as HTMLCanvasElement;
    const { data } = (element as HTMLCanvasElement)
      .getContext("2d")!
      .getImageData(0, 0, width, height);
    const cells: Array<{ x: number; y: number; color: number[] }> = [];
    for (let i = 0; i < width * height; i++) {
      const color = [...data.subarray(i * 4, i * 4 + 3)];
      if (Math.max(...color) < 60) continue;
      const [x, y] = [i % width, Math.floor(i / width)];
      cells.push({ x: x / (width - 1), y: y / (height - 1), color });
    }
    return cells;
  });

test("the scopes show the levels and the hues of the photo", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await expect(scope(page, "Histogram")).toBeVisible();

  await tab(page, "Vectorscope").click();
  // Three colors, so three places: the middle, towards red, towards blue.
  await expect
    .poll(async () => (await lit(page, "Vectorscope")).length)
    .toBe(3);
  const hues = await lit(page, "Vectorscope");
  expect(hues.some(({ x, y }) => Math.hypot(x - 0.5, y - 0.5) < 0.01)).toBe(
    true,
  );
  expect(hues.some(({ x, y }) => y < 0.25 && x < 0.5)).toBe(true);
  expect(hues.some(({ x, y }) => x > 0.75 && y > 0.5)).toBe(true);

  await tab(page, "Waveform").click();
  await expect
    .poll(async () => (await lit(page, "Waveform")).length)
    .toBeGreaterThan(200);
  // Each channel is at its level, in its third of the photo.
  for (const { x, y, color } of await lit(page, "Waveform")) {
    const band = Bands[Math.min(2, Math.floor(x * 3))]!;
    const level = Math.round((1 - y) * 255);
    color.forEach((light, channel) => {
      if (light > 60)
        expect(Math.abs(band[channel]! - level)).toBeLessThanOrEqual(1);
    });
  }

  await tab(page, "Parade").click();
  // Red is by itself in the first third: high, middle, low.
  await expect
    .poll(async () => {
      const red = (await lit(page, "RGB parade")).filter(({ x }) => x < 0.33);
      return [...new Set(red.map(({ y }) => Math.round((1 - y) * 255)))];
    })
    .toEqual([200, 120, 40]);
});

test("the scopes follow the edit", async ({ page }) => {
  await openFolder(page, [grayRamp]);
  await tab(page, "Waveform").click();
  const brightestAt = async (at: number) => {
    const cells = await lit(page, "Waveform");
    const column = cells.filter(({ x }) => Math.abs(x - at) < 0.005);
    return Math.max(0, ...column.map(({ y }) => 1 - y));
  };
  await expect.poll(() => brightestAt(0.5)).toBeCloseTo(0.5, 1);
  await press(page, "Exposure", "ArrowRight", 20);
  await expect.poll(() => brightestAt(0.5)).toBeGreaterThan(0.6);
});

test("the color under the pointer is told, and marked on the scopes", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  const panel = (name: string) => page.getByRole("region", { name });
  // Out of the tabs, to see both at once.
  await search(page, "Move Vectorscope to the left");
  await expect(panel("Vectorscope")).toBeVisible();
  const box = (await photo(page, bands.name).boundingBox())!;
  const readout = (name: string) =>
    panel(name).getByLabel("Color under the pointer");
  const marks = panel("Levels").or(panel("Vectorscope")).locator("[data-mark]");
  await expect(marks).toHaveCount(0);

  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2);
  await expect(readout("Levels")).toHaveText("R200G40B40");
  await expect(readout("Vectorscope")).toHaveText(/H0S63/);
  // One line for each level, and one ring for the hue.
  await expect(marks).toHaveCount(4);
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height / 2);
  await expect(readout("Levels")).toHaveText("R40G60B220");
  await expect(readout("Vectorscope")).toHaveText(/H233S71/);
  await page.mouse.move(2, 2);
  await expect(marks).toHaveCount(0);
});

test("each scope is a panel, and the chosen one is there after a refresh", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await expect(scope(page, "Histogram")).toBeVisible();
  await tab(page, "Vectorscope").click();
  await expect(scope(page, "Vectorscope")).toBeVisible();
  await tab(page, "Parade").click();
  await expect(scope(page, "Histogram")).toHaveCount(0);
  await expect(scope(page, "RGB parade")).toBeVisible();
  await expect(scope(page, "Vectorscope")).toHaveCount(0);
  await openFolder(page, [bands]);
  await expect(scope(page, "RGB parade")).toBeVisible();
  await expect(scope(page, "Histogram")).toHaveCount(0);
});
