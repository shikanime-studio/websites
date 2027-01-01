import type { Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { bitmapFile } from "../testings/chart";
import {
  addStep,
  choose,
  colorsAt,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "../testings/folder";

/** Edits for some colors of a photo only, which are picked from it. */

const [Red, Green, Blue, Gray] = [
  [190, 60, 60],
  [60, 190, 60],
  [60, 60, 190],
  [120, 120, 120],
] as const satisfies readonly Color[];
const Bands: readonly Color[] = [Red, Green, Blue, Gray];
const bands = bitmapFile(
  "bands.bmp",
  240,
  160,
  (x) => Bands[Math.floor(x / 60)]!,
);

const seen = (page: Page, y = 0.5) =>
  colorsAt(
    page,
    bands.name,
    Bands.map((_, i) => [(i + 0.5) / 4, y] as const),
  );

/** Click in the middle of a band, by its number. */
async function pick(page: Page, band: number) {
  const box = (await photo(page, bands.name).boundingBox())!;
  await page.mouse.click(
    box.x + (box.width * (band + 0.5)) / 4,
    box.y + box.height / 2,
  );
}

const spread = ([r, g, b]: Color) => Math.max(r, g, b) - Math.min(r, g, b);
const isGray = (color: Color) => spread(color) < 3;

test.beforeEach(async ({ page }) => {
  await openFolder(page, [bands]);
});

test("a step is for the colors that are picked, and no others", async ({
  page,
}) => {
  await addStep(page, "Color range");
  await pick(page, 1);
  // What it is for shows while the mouse rests on it.
  await page
    .getByRole("list", { name: "Graph" })
    .getByRole("button", { name: "Range 1", exact: true })
    .hover();
  await expect
    .poll(async () => (await seen(page)).map(isGray))
    .toEqual([...[true, false, true, true]]);
  expect((await seen(page))[1]).toEqual(Green);
  await page.mouse.move(0, 0);
  await expect(versions(page).first()).toContainText("Range 1");

  await press(page, "Exposure", "ArrowRight", 30);
  await expect.poll(async () => (await seen(page))[1]![1]).toBeGreaterThan(210);
  expect((await seen(page)).filter((_, i) => i !== 1)).toEqual([
    Red,
    Blue,
    Gray,
  ]);

  // Another color with Shift, and the first one stays.
  await page.keyboard.down("Shift");
  await pick(page, 2);
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await seen(page))[2]![2]).toBeGreaterThan(210);
  const both = await seen(page);
  expect(both[1]![1]).toBeGreaterThan(210);
  expect([both[0], both[3]]).toEqual([Red, Gray]);

  await page.getByRole("switch", { name: "Invert range" }).click();
  await expect.poll(async () => (await seen(page))[0]![0]).toBeGreaterThan(210);
  const others = await seen(page);
  expect([others[1], others[2]]).toEqual([Green, Blue]);
});

test("colors are picked as they were before the step", async ({ page }) => {
  await addStep(page, "Color range");
  await pick(page, 1);
  await expect(slider(page, "Range hue")).toHaveAttribute(
    "aria-valuenow",
    "0.33",
  );
  await press(page, "Saturation", "Home");
  await expect.poll(async () => isGray((await seen(page))[1]!)).toBe(true);
  // It is gray on screen, but the step is still given a green.
  await pick(page, 0);
  await expect.poll(async () => isGray((await seen(page))[0]!)).toBe(true);
  await pick(page, 1);
  await expect(slider(page, "Range hue")).toHaveAttribute(
    "aria-valuenow",
    "0.33",
  );
  await expect.poll(async () => (await seen(page))[0]).toEqual(Red);
});

test("a step goes from a gradient to some colors, and back", async ({
  page,
}) => {
  await addStep(page, "Linear gradient");
  await press(page, "Softness", "Home");
  await press(page, "Exposure", "ArrowRight", 30);
  const top = async (band: number) => (await seen(page, 0.2))[band]!;
  await expect.poll(async () => (await top(0))[0]).toBeGreaterThan(210);
  await choose(page, "Applies to", "Color range");
  await pick(page, 2);
  await page.mouse.move(0, 0);
  await expect.poll(() => top(0)).toEqual(Red);
  // All of the photo has these colors, and not only the half of the gradient.
  for (const y of [0.2, 0.8]) {
    const now = await seen(page, y);
    expect(now[2]![2]).toBeGreaterThan(210);
    expect(now[1]).toEqual(Green);
  }
  await choose(page, "Applies to", "Linear gradient");
  await expect(slider(page, "Range hue")).toHaveCount(0);
  await expect.poll(async () => (await top(0))[0]).toBeGreaterThan(210);
});
