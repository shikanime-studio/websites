import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import { Record } from "effect";
import { DrawnFaces, drawnPeople, DrawnSize } from "./drawn-face";
import { colorsAt, openFolder, picture, press, settled } from "./folder";

/**
 * Another color for hair, clothes and eyes, and lines around those, on two people who are only
 * drawn. What is hair and what is cloth is found by the model itself.
 */

/** So many pixels from between the eyes. */
const Places = {
  hair: [0, -165],
  clothes: [150, 420],
  brow: [58, -46],
  // Between the pupil and the glint, and the lashes above them.
  iris: [47, 1],
  lashes: [55, -10],
  hollow: [-72, 92],
  cheek: [-60, 60],
  wall: [270, -200],
} as const;
type Place = keyof typeof Places;

/** How each place looks, for each of the two. */
async function look(page: Page, name: string) {
  await settled(page, name);
  const names = Record.keys(Places);
  const all = await colorsAt(
    page,
    name,
    DrawnFaces.flatMap(({ x, y }) =>
      names.map((place): readonly [number, number] => [
        (x + Places[place][0]) / DrawnSize.width,
        (y + Places[place][1]) / DrawnSize.height,
      ]),
    ),
  );
  return Record.map(Places, (_, place): readonly Color[] => {
    const at = names.indexOf(place);
    return [all[at]!, all[at + names.length]!];
  });
}
type Look = Awaited<ReturnType<typeof look>>;

/** How far a place moved for each of the two, by its largest channel. */
const moved = (was: Look, now: Look, place: Place) =>
  was[place].map((color, who) =>
    Math.max(
      ...color.map((value, i) => Math.abs(value - now[place][who]![i]!)),
    ),
  );

async function openDrawn(page: Page) {
  const file = await drawnPeople(page);
  await openFolder(page, [file], "/?workspace=effects");
  return file.name;
}

async function add(page: Page, change: string) {
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page.getByRole("menuitem", { name: change }).click();
}

const Steps = [
  { change: "Change hair color", place: "hair" },
  { change: "Change the color of clothes", place: "clothes" },
  { change: "Fill in eyebrows", place: "brow" },
  { change: "Change eye color", place: "iris" },
  { change: "Add contour", place: "hollow" },
] as const;

test("each step colors its own part of both people, and no other", async ({
  page,
}) => {
  const name = await openDrawn(page);
  let before = await look(page, name);
  for (const { change, place } of Steps) {
    await test.step(change, async () => {
      await add(page, change);
      await expect
        .poll(async () =>
          Math.min(...moved(before, await look(page, name), place)),
        )
        .toBeGreaterThan(3);
      const after = await look(page, name);
      for (const other of Record.keys(Places)) {
        if (other === place) continue;
        expect(Math.max(...moved(before, after, other)), other).toBeLessThan(4);
      }
      before = after;
    });
  }
});

test("dark hair can be bleached until a color shows on it", async ({
  page,
}) => {
  const name = await openDrawn(page);
  const before = await look(page, name);
  await add(page, "Change hair color");
  const people = page.getByRole("group", { name: "People", exact: true });
  await people.getByRole("combobox", { name: "Who" }).click();
  await page.getByRole("option", { name: "Person 2, from the left" }).click();
  await press(page, "Recolor", "End");
  // From red to blue.
  await press(page, "New hue", "ArrowRight", 60);
  await press(page, "Bleach or darken", "End");
  const blueness = async () => {
    const [red, , blue] = (await look(page, name)).hair[1]!;
    return blue - red;
  };
  await expect.poll(blueness).toBeGreaterThan(60);
  const after = await look(page, name);
  expect(moved(before, after, "hair")[0]).toBeLessThan(4);
  await press(page, "Bleach or darken", "Home");
  await expect
    .poll(async () => Math.max(...(await look(page, name)).hair[1]!))
    .toBeLessThan(Math.max(...before.hair[1]!));
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("hair can be colored with a thumb", async ({ page }) => {
    const name = await openDrawn(page);
    const plain = await settled(page, name);
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page.getByRole("menuitem", { name: "Change hair color" }).tap();
    await expect.poll(() => picture(page, name)).not.toBe(plain);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
