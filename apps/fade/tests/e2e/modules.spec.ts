import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  press,
  slider,
  versions,
} from "./folder";

/** What each control does to the photo on screen. */

const { name, bytes } = fixture("_DSC0385.JPG");

const steps = [0.02, 0.15, 0.3, 0.7, 0.85, 0.98];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));
const isTop = (_: unknown, i: number) => grid[i]![1] < 0.5;
const isBottom = (_: unknown, i: number) => grid[i]![1] > 0.5;

const isCorner = ([x, y]: readonly [number, number]) => x > 0.9 && y > 0.9;
const isMid = ([x, y]: readonly [number, number]) => x === 0.7 && y === 0.3;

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

/** What is shown once the frames of the last change have all arrived. */
async function settled(page: Page) {
  let last = await colors(page);
  await expect
    .poll(
      async () => {
        const before = last;
        last = await colors(page);
        return same(before, last);
      },
      { intervals: [500] },
    )
    .toBe(true);
  return last;
}

let original: Color[];

test.beforeEach(async ({ page }) => {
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

test("a tone curve is bent by dragging its points", async ({ page }) => {
  const plot = page.getByRole("img", { name: "Tone curve" });
  const drag = async (knot: string, by: number) => {
    const point = plot.locator(`[data-knot="${knot}"]`);
    await point.scrollIntoViewIfNeeded();
    const [{ x, y, width, height }, area] = [
      (await point.boundingBox())!,
      (await plot.boundingBox())!,
    ];
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    // The plot has a margin, so that its outer points can be seen whole.
    const full = area.height / 1.08;
    await page.mouse.move(x + width / 2, y + height / 2 - by * full, {
      steps: 5,
    });
    await page.mouse.up();
  };
  await drag("allMidtones", 0.2);
  await shows(page, (now) => brightness(now) > brightness(original) + 20);
  await expect(slider(page, "Curve midtones")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
  await plot.locator('[data-knot="allMidtones"]').dblclick();
  await shows(page, (now) => same(now, original));

  // Only red, and only where there is some.
  await page
    .getByRole("radiogroup", { name: "Curve group", exact: true })
    .getByRole("radio", { name: "Red", exact: true })
    .click();
  await drag("redShadows", -0.2);
  await shows(
    page,
    (now) =>
      now.some(([r], i) => r < original[i]![0] - 10) &&
      now.every(
        ([, g, b], i) => g === original[i]![1] && b === original[i]![2],
      ),
  );
});

test("the color mixer takes out one color and leaves the others", async ({
  page,
}) => {
  const hueOf = ([r, g, b]: Color) => {
    const [top, bottom] = [Math.max(r, g, b), Math.min(r, g, b)];
    if (top - bottom < 30) return null;
    if (top === r) return (((g - b) / (top - bottom) + 6) % 6) * 60;
    if (top === g) return ((b - r) / (top - bottom) + 2) * 60;
    return ((r - g) / (top - bottom) + 4) * 60;
  };
  await page.getByRole("radio", { name: "Saturation", exact: true }).click();
  const ranges = ["Red", "Orange", "Yellow", "Green"];
  for (const range of ranges) await press(page, `${range} saturation`, "Home");
  // From red to green nothing is left; blue, across the wheel, is as it was.
  await shows(page, (now) =>
    now.every((color, i) => {
      const hue = hueOf(original[i]!);
      if (hue === null) return true;
      if (hue > 5 && hue < 115) return strongest([color]) < 4;
      return hue < 185 || hue > 295 || same([color], [original[i]!]);
    }),
  );
  expect(original.some((color) => (hueOf(color) ?? 200) < 115)).toBe(true);
});

test("a preset can be saved, used on another overlay, and deleted", async ({
  page,
}) => {
  const presets = page.getByRole("list", { name: "Presets" });
  const apply = (label: string) =>
    presets.getByRole("button", { name: label, exact: true }).click();
  await apply("Black and white");
  await shows(page, (now) => strongest(now) < 2);

  await page.getByRole("textbox", { name: "New preset" }).fill("Gray");
  await page.getByRole("button", { name: "Save as preset" }).click();
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await shows(page, (now) => same(now, original));

  await page.getByRole("button", { name: "Add linear" }).click();
  await press(page, "Softness", "Home");
  await apply("Gray");
  await shows(
    page,
    (now) =>
      strongest(now.filter(isTop)) < 2 &&
      same(now.filter(isBottom), original.filter(isBottom)),
  );
  await page.getByRole("button", { name: "Delete preset Gray" }).click();
  await expect(presets.getByRole("button", { name: "Gray" })).toHaveCount(0);
});

test("a vignette follows the frame, and dehaze deepens the photo", async ({
  page,
}) => {
  const corners = (list: readonly Color[]) =>
    list.filter((_, i) => grid[i]!.every((at) => at < 0.1 || at > 0.9));
  const middle = (list: readonly Color[]) =>
    list.filter((_, i) => grid[i]!.every((at) => at > 0.2 && at < 0.8));
  await press(page, "Exposure", "ArrowRight", 40);
  await shows(page, (now) => brightness(now) > brightness(original) + 20);
  const bright = await settled(page);
  await enter(page, "Effects");
  await press(page, "Vignette", "Home");
  await shows(page, (now) => brightness(corners(now)) < 5);
  expect(middle(await settled(page))).toEqual(middle(bright));
  expect(brightness(corners(bright))).toBeGreaterThan(10);

  await press(page, "Vignette", "ArrowRight", 100);
  await shows(page, (now) => same(now, bright));
  await press(page, "Dehaze", "Home");
  await shows(page, (now) => brightness(now) > brightness(bright) + 20);
  await press(page, "Dehaze", "End");
  await shows(page, (now) => brightness(now) < brightness(bright));
});

test("a lens is corrected for the whole photo only", async ({ page }) => {
  await enter(page, "Frame");
  await press(page, "Dark corners", "End");
  // Corners are lit, and the middle stays.
  await shows(page, (now) => {
    const [corner, middle] = [grid.findIndex(isCorner), grid.findIndex(isMid)];
    const lit = brightness([now[corner]!]) - brightness([original[corner]!]);
    const kept = brightness([now[middle]!]) - brightness([original[middle]!]);
    return lit > 5 && lit > kept + 5;
  });
  const lit = await settled(page);
  // Another overlay has no lens of its own, and leaves this one be. What it covers
  // is red until it changes something.
  await enter(page, "Color");
  await page.getByRole("button", { name: "Add linear" }).click();
  // Its name says it is not of the step, as that of the others does.
  await expect(
    page.getByRole("button", { name: "Lens", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Light: Linear 1", exact: true }),
  ).toBeVisible();
  await expect(slider(page, "Exposure")).toBeVisible();
  await shows(page, (now) => !same(now, lit));
  const covered = await settled(page);
  await enter(page, "Frame");
  await expect(slider(page, "Dark corners")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  expect(await settled(page)).toEqual(covered);
});

test("grain roughens the photo, as strong as its slider says", async ({
  page,
}) => {
  await enter(page, "Effects");
  await press(page, "Grain size", "End");
  await press(page, "Grain", "End");
  const apart = (now: readonly Color[]) =>
    now
      .flat()
      .reduce((sum, v, i) => sum + Math.abs(v - original.flat()[i]!), 0);
  await shows(page, (now) => apart(now) > 200);
  const strong = apart(await settled(page));
  await press(page, "Grain", "ArrowLeft", 70);
  await shows(page, (now) => apart(now) > 0 && apart(now) < strong / 2);
  await expect(versions(page).first()).toContainText("Grain");
  await press(page, "Grain", "Home");
  await shows(page, (now) => same(now, original));
});

test("pixel sort orders the colors of each line", async ({ page }) => {
  await enter(page, "Effects");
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
  const [top, bottom] = [original.filter(isTop), original.filter(isBottom)];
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
