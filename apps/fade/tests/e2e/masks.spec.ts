import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import { bitmapFile, colorChart } from "./chart";
import { colorsAt, openFolder, photo, press, settled } from "./folder";

/** Where a step shows, and how branches become one picture. */

const gray = bitmapFile("gray.bmp", 200, 200, () => [90, 90, 90]);

const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });

/** How much of the photo is lighter than it was, and where that is. */
async function lit(page: Page) {
  const shares = await photo(page, gray.name).evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
    const most = data.reduce((a, v, i) => (i % 4 === 0 ? Math.max(a, v) : a));
    let [sum, x, y, partly] = [0, 0, 0, 0];
    for (let i = 0; i < width * height; i++) {
      const share = (data[i * 4]! - 90) / Math.max(1, most - 90);
      sum += share;
      x += (share * (i % width)) / width;
      y += (share * Math.floor(i / width)) / height;
      if (share > 0.02 && share < 0.98) partly++;
    }
    const all = width * height;
    return { all: sum / all, x: x / sum, y: y / sum, partly: partly / all };
  });
  return shares;
}
type Lit = Awaited<ReturnType<typeof lit>>;

/** Frames come a moment after the control moves. */
const shows = (page: Page, check: (now: Lit) => boolean) =>
  expect.poll(async () => check(await lit(page))).toBe(true);

test("a radial mask goes where its sliders say", async ({ page }) => {
  test.setTimeout(90_000);
  await openFolder(page, [gray]);
  await button(page, "Add radial").click();
  await press(page, "Exposure", "ArrowRight", 20);
  await press(page, "Center X", "Home");
  await shows(page, ({ x }) => x < 0.3);
  await press(page, "Center X", "End");
  await shows(page, ({ x }) => x > 0.7);
  await press(page, "Center Y", "Home");
  await shows(page, ({ x, y }) => x > 0.7 && y < 0.3);
  await press(page, "Center Y", "End");
  await shows(page, ({ x, y }) => x > 0.7 && y > 0.7);
  await press(page, "Softness", "Home");
  await shows(page, ({ partly }) => partly < 0.02);

  await press(page, "Size", "ArrowLeft", 100);
  await press(page, "Size", "ArrowRight", 20);
  await settled(page, gray.name);
  const small = await lit(page);
  await press(page, "Size", "ArrowRight", 20);
  await shows(page, ({ all }) => all > small.all * 2);
  await press(page, "Softness", "End");
  await shows(page, ({ partly }) => partly > 0.05);
});

test("a linear mask turns and moves", async ({ page }) => {
  test.setTimeout(90_000);
  await openFolder(page, [gray]);
  await button(page, "Add linear").click();
  await press(page, "Exposure", "ArrowRight", 20);
  await press(page, "Softness", "Home");
  // The upper half, until it is turned.
  await shows(
    page,
    ({ all, x, y }) =>
      Math.abs(all - 0.5) < 0.02 && Math.abs(x - 0.5) < 0.02 && y < 0.3,
  );
  await press(page, "Angle", "ArrowRight", 90);
  await shows(
    page,
    ({ x, y }) => Math.abs(x - 0.5) > 0.2 && Math.abs(y - 0.5) < 0.02,
  );
  await press(page, "Angle", "ArrowRight", 90);
  await shows(page, ({ x, y }) => Math.abs(x - 0.5) < 0.02 && y > 0.7);
  await press(page, "Position", "ArrowRight", 25);
  await shows(page, ({ all }) => Math.abs(Math.abs(all - 0.5) - 0.25) < 0.03);
});

test("a brush is as large and as soft as it is set", async ({ page }) => {
  test.setTimeout(90_000);
  await openFolder(page, [gray]);
  await button(page, "Add brush").click();
  await press(page, "Exposure", "ArrowRight", 20);
  const dab = async (x: number) => {
    const box = (await photo(page, gray.name).boundingBox())!;
    const { all } = await lit(page);
    await page.mouse.click(box.x + x * box.width, box.y + box.height / 2);
    await expect.poll(async () => (await lit(page)).all).not.toBe(all);
    await settled(page, gray.name);
    return lit(page);
  };
  // As a share of what is painted, so that one dab does not count for another.
  await press(page, "Brush softness", "Home");
  await press(page, "Brush size", "Home");
  await press(page, "Brush size", "ArrowRight", 10);
  const small = await dab(0.2);
  expect(small.partly).toBeLessThan(small.all / 2);
  await press(page, "Brush size", "ArrowRight", 10);
  const large = await dab(0.5);
  expect(large.all - small.all).toBeGreaterThan(small.all * 2);
  await press(page, "Brush softness", "End");
  const soft = await dab(0.8);
  expect(soft.partly - large.partly).toBeGreaterThan(small.partly * 2);
});

const steps = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));

test("branches are blended as each blend mode says", async ({ page }) => {
  test.setTimeout(150_000);
  const { name } = colorChart;
  await openFolder(page, [colorChart]);
  const seen = async () => {
    await settled(page, name);
    return colorsAt(page, name, grid);
  };
  const isLike = async (wanted: number[][]) => {
    const now: readonly Color[] = await colorsAt(page, name, grid);
    return Math.max(
      ...now.flatMap((color, i) =>
        color.map((value, n) => Math.abs(value - wanted[i]![n]!)),
      ),
    );
  };

  const photoColors = await seen();
  await button(page, "Add radial").click();
  await press(page, "Exposure", "ArrowRight", 10);
  await press(page, "Temperature", "End");
  const first = await seen();
  await button(page, "Hide Radial 1").click();
  await button(page, "Add linear").click();
  await press(page, "Exposure", "ArrowLeft", 10);
  await press(page, "Tint", "End");
  const second = await seen();
  expect(first).not.toEqual(photoColors);
  expect(second).not.toEqual(photoColors);
  /** What comes of each color, from those of the photo and of both branches. */
  const blended = (of: (photo: number, a: number, b: number) => number) =>
    photoColors.map((color, i) =>
      color.map((value, n) =>
        Math.max(0, Math.min(255, of(value, first[i]![n]!, second[i]![n]!))),
      ),
    );

  // Side by side, each from the photo as it was.
  await button(page, "Show Radial 1").click();
  await button(page, "Radial 1").click();
  await button(page, "Split").click();
  await button(page, "Linear 1").click();
  await button(page, "Move earlier").click();
  await expect(button(page, "Empty branch")).toHaveCount(0);
  await button(page, "Split 1: Add").click();

  const Laws = [
    ["Add", (p, a, b) => a + b - p],
    ["Mix", (_, a, b) => (a + b) / 2],
    ["Lighten", (_, a, b) => Math.max(a, b)],
    ["Darken", (_, a, b) => Math.min(a, b)],
  ] satisfies Array<[string, (p: number, a: number, b: number) => number]>;
  for (const [mode, law] of Laws) {
    await test.step(mode, async () => {
      if (mode !== "Add") {
        await page.getByRole("combobox", { name: "Blend" }).click();
        await page.getByRole("option", { name: mode }).click();
      }
      await expect(button(page, `Split 1: ${mode}`)).toBeVisible();
      await expect.poll(() => isLike(blended(law))).toBeLessThanOrEqual(3);
    });
  }

  // Half of it, and none.
  await press(page, "Opacity", "ArrowLeft", 50);
  await expect
    .poll(() => isLike(blended((p, a, b) => (p + Math.min(a, b)) / 2)))
    .toBeLessThanOrEqual(3);
  await press(page, "Opacity", "Home");
  await expect.poll(() => isLike(blended((p) => p))).toBeLessThanOrEqual(1);

  // A third branch is the photo itself, and gets its share.
  await press(page, "Opacity", "End");
  await page.getByRole("combobox", { name: "Blend" }).click();
  await page.getByRole("option", { name: "Mix" }).click();
  await button(page, "Add branch").click();
  await expect(button(page, "Empty branch")).toBeVisible();
  await expect
    .poll(() => isLike(blended((p, a, b) => (p + a + b) / 3)))
    .toBeLessThanOrEqual(3);
});
