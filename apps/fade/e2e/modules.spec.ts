import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  fixture,
  openFolder,
  press,
  versions,
} from "./folder";

/** What each control does to the photo on screen. */

const { name, bytes } = fixture("_DSC0385.JPG");

const steps = [0.02, 0.15, 0.3, 0.7, 0.85, 0.98];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));
const isTop = (_: unknown, i: number) => grid[i]![1] < 0.5;
const isBottom = (_: unknown, i: number) => grid[i]![1] > 0.5;

const colors = (page: Page) => colorsAt(page, name, grid);
const brightness = (list: readonly Color[]) =>
  list.flat().reduce((sum, value) => sum + value, 0) / list.length;
const strongest = (list: readonly Color[]) =>
  Math.max(...list.map((color) => Math.max(...color) - Math.min(...color)));

/** Frames come a moment after the control moves. */
const shows = (page: Page, check: (now: Color[]) => boolean) =>
  expect.poll(async () => check(await colors(page))).toBe(true);
const same = (a: readonly Color[], b: readonly Color[]) =>
  JSON.stringify(a) === JSON.stringify(b);

let original: Color[];

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, [{ name, bytes }]);
  original = await colors(page);
  expect(strongest(original)).toBeGreaterThan(20);
});

test("light and color change the whole photo, and history undoes it", async ({
  page,
}) => {
  await press(page, "Saturation", "Home");
  await shows(page, (now) => strongest(now) < 2);
  const gray = await colors(page);
  await press(page, "Exposure", "ArrowRight", 20);
  await shows(page, (now) => brightness(now) > brightness(gray) + 20);

  await expect(versions(page)).not.toHaveCount(1);
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await shows(page, (now) => same(now, original));
});

test("color tone tints a gray photo", async ({ page }) => {
  await press(page, "Saturation", "Home");
  await shows(page, (now) => strongest(now) < 2);
  // With no hue chosen the tint is red.
  await press(page, "Midtones amount", "End");
  await shows(
    page,
    (now) =>
      now.every(([r, g]) => r >= g - 1) && now.some(([r, g]) => r > g + 20),
  );
});

test("pixel sort orders the colors of each line", async ({ page }) => {
  await press(page, "From brightness", "Home");
  await press(page, "To brightness", "End");
  await press(page, "Length", "End");
  const luma = ([r, g, b]: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  await shows(page, (now) =>
    now.every(
      (color, i) =>
        i % steps.length === 0 || luma(color) >= luma(now[i - 1]!) - 2,
    ),
  );
});

test("a linear mask edits one half, and inverted the other", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add linear" }).click();
  await press(page, "Softness", "Home");
  await press(page, "Exposure", "ArrowRight", 20);
  const [top, bottom] = [
    original.filter(isTop),
    original.filter(isBottom),
  ];
  await shows(
    page,
    (now) =>
      same(now.filter(isBottom), bottom) &&
      brightness(now.filter(isTop)) > brightness(top) + 10,
  );
  await page.getByRole("switch", { name: "Invert mask" }).click();
  await shows(
    page,
    (now) =>
      same(now.filter(isTop), top) &&
      brightness(now.filter(isBottom)) > brightness(bottom) + 10,
  );
});

test("an overlay hidden, transparent or removed leaves no trace", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add radial" }).click();
  await press(page, "Size", "End");
  await press(page, "Exposure", "ArrowRight", 20);
  const isEdited = (now: Color[]) => brightness(now) > brightness(original) + 5;
  const isOriginal = (now: Color[]) => same(now, original);
  await shows(page, isEdited);

  await page.getByRole("button", { name: "Hide Radial 1" }).click();
  await shows(page, isOriginal);
  await page.getByRole("button", { name: "Show Radial 1" }).click();
  await shows(page, isEdited);

  await press(page, "Opacity", "Home");
  await shows(page, isOriginal);
  await press(page, "Opacity", "End");
  await shows(page, isEdited);

  await page.getByRole("button", { name: "Remove Radial 1" }).click();
  await shows(page, isOriginal);
});
