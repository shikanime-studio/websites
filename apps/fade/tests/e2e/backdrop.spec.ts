import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  fixture,
  openFolder,
  picture,
  settled,
  slider,
  versions,
} from "./folder";

/**
 * Another backdrop behind figurines, which the model takes for people. It knows
 * nothing of the stone that one of them sits on, as with a prop that it has
 * never seen.
 */

const plain = fixture("_DSC0466.JPG");
const tiled = fixture("_DSC0455.JPG");

/** Fractions of the photo. */
const Wall = [
  [0.1, 0.1],
  [0.5, 0.1],
  [0.9, 0.1],
  [0.9, 0.35],
] as const;
const Dress = [
  [0.55, 0.52],
  [0.56, 0.48],
] as const;
const Stone = [
  [0.3, 0.83],
  [0.5, 0.8],
] as const;
type Places = ReadonlyArray<readonly [number, number]>;

const apart = (a: Color, b: Color) =>
  Math.max(...a.map((value, i) => Math.abs(value - b[i]!)));

/** The most that any of the places has moved, and the least. */
const moved = (was: readonly Color[], now: readonly Color[]) => {
  const all = was.map((color, i) => apart(color, now[i]!));
  return { most: Math.max(...all), least: Math.min(...all) };
};

const look = async (page: Page, name: string, places: Places) => {
  await settled(page, name);
  return colorsAt(page, name, places);
};

async function add(page: Page, change: string) {
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page.getByRole("menuitem", { name: change }).click();
}

test("a new backdrop is one color, and who is in front stays", async ({
  page,
}) => {
  const { name } = plain;
  await openFolder(page, [plain], "/?workspace=effects");
  const wall = await look(page, name, Wall);
  const dress = await look(page, name, Dress);
  const stone = await look(page, name, Stone);

  // Before any slider is moved.
  await add(page, "Change the backdrop");
  await expect
    .poll(async () => moved(wall, await look(page, name, Wall)).least)
    .toBeGreaterThan(10);
  expect(moved(dress, await look(page, name, Dress)).most).toBeLessThan(4);

  await test.step("without a light on it, it is the same all over", async () => {
    await slider(page, "Backdrop light").press("Home");
    await expect
      .poll(async () => {
        const [first, ...others] = await look(page, name, Wall);
        return Math.max(...others.map((color) => apart(first!, color)));
      })
      .toBeLessThan(3);
  });

  await test.step("what stands out from it can be kept", async () => {
    const { least } = moved(stone, await look(page, name, Stone));
    expect(least).toBeGreaterThan(30);
    await slider(page, "Keep what stands out").press("End");
    await expect
      .poll(async () => moved(stone, await look(page, name, Stone)).most)
      .toBeLessThan(least / 2);
    expect(moved(wall, await look(page, name, Wall)).least).toBeGreaterThan(10);
  });

  await test.step("the old backdrop is there again without it", async () => {
    await versions(page).last().getByRole("button").first().click();
    await expect
      .poll(async () => moved(wall, await look(page, name, Wall)).most)
      .toBeLessThan(1);
  });
});

test("a blurred backdrop loses its pattern, and nobody theirs", async ({
  page,
}) => {
  const { name } = tiled;
  /** Down the wall, over its tiles. */
  const line = Array.from({ length: 60 }, (_, i) => [0.93, i / 150] as const);
  const steepest = (colors: readonly Color[]) =>
    Math.max(...colors.slice(1).map((color, i) => apart(color, colors[i]!)));
  const face = [
    [0.43, 0.41],
    [0.5, 0.55],
  ] as const;
  await openFolder(page, [tiled], "/?workspace=effects");
  const before = steepest(await look(page, name, line));
  const seen = await look(page, name, face);
  await add(page, "Blur the backdrop");
  await slider(page, "Backdrop blur").press("End");
  await expect
    .poll(async () => steepest(await look(page, name, line)))
    .toBeLessThan(before / 2);
  expect(moved(seen, await look(page, name, face)).most).toBeLessThan(4);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a backdrop can be changed with a thumb", async ({ page }) => {
    const { name } = plain;
    await openFolder(page, [plain], "/?workspace=effects");
    const before = await settled(page, name);
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page.getByRole("menuitem", { name: "Change the backdrop" }).tap();
    await expect(slider(page, "New backdrop")).toBeVisible();
    await expect.poll(() => picture(page, name)).not.toBe(before);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
