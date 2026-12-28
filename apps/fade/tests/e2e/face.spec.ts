import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { Record } from "effect";
import {
  colorsAt,
  fixture,
  openFolder,
  picture,
  settled,
  slider,
} from "./folder";

/**
 * Retouching parts of a face, on NASA's portrait of Eileen Collins next to its
 * mirror image. It is known where the parts are, and the points of the face are
 * found by the model itself.
 */

const two = fixture("two-people.jpg");
const { name } = two;

/** Fractions of the photo, of whoever is on the left. */
const Places = {
  lip: [0.2173, 0.297],
  teeth: [0.2173, 0.285],
  lid: [0.2427, 0.188],
  cheek: [0.249, 0.237],
  forehead: [0.222, 0.155],
  wall: [0.34, 0.05],
} as const;
type Place = keyof typeof Places;
/** The same of the other person, who is a mirror image. */
const mirrored = ([x, y]: readonly [number, number]) => [1 - x, y] as const;

type Colors = Awaited<ReturnType<typeof colorsAt>>;
async function look(page: Page): Promise<Record.ReadonlyRecord<Place, Colors>> {
  await settled(page, name);
  const names = Object.keys(Places);
  const places = Object.values(Places);
  const all = await colorsAt(page, name, [...places, ...places.map(mirrored)]);
  return Record.map(Places, (_, place) => {
    const at = names.indexOf(place);
    return [all[at]!, all[at + names.length]!];
  });
}

/** How far a place moved for each of the two, by its largest channel. */
const moved = (was: Colors, now: Colors) =>
  was.map((color, i) =>
    Math.max(...color.map((value, n) => Math.abs(value - now[i]![n]!))),
  );

async function add(page: Page, retouch: string) {
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page.getByRole("menuitem", { name: retouch }).click();
}

const Retouches = [
  { retouch: "Add lip color", place: "lip" },
  { retouch: "Add blush", place: "cheek" },
  { retouch: "Add eye shadow", place: "lid" },
  { retouch: "Whiten teeth", place: "teeth" },
] as const;

test("each retouch changes its own part of both faces, and no other", async ({
  page,
}) => {
  await openFolder(page, [two], "/?workspace=effects");
  let before = await look(page);
  for (const { retouch, place } of Retouches) {
    await test.step(retouch, async () => {
      // Before any slider is moved.
      await add(page, retouch);
      await expect
        .poll(async () =>
          Math.min(...moved(before[place], (await look(page))[place])),
        )
        .toBeGreaterThan(3);
      const after = await look(page);
      for (const other of Record.keys(Places)) {
        if (other === place) continue;
        const most = Math.max(...moved(before[other], after[other]));
        expect(most, other).toBeLessThan(4);
      }
      before = after;
    });
  }
});

test("parts of a face can be chosen for any step", async ({ page }) => {
  await openFolder(page, [two], "/?workspace=effects");
  const before = await look(page);
  await add(page, "Add lip color");
  const people = page.getByRole("group", { name: "People", exact: true });
  await people.getByRole("combobox", { name: "Who" }).click();
  await page.getByRole("option", { name: "Person 2, from the left" }).click();
  await people.getByRole("checkbox", { name: "Cheeks" }).click();
  await slider(page, "Makeup").press("End");
  await expect
    .poll(async () => moved(before.cheek, (await look(page)).cheek)[1])
    .toBeGreaterThan(5);
  const after = await look(page);
  const lips = moved(before.lip, after.lip);
  expect(lips[1]).toBeGreaterThan(5);
  expect(lips[0]).toBeLessThan(4);
  expect(moved(before.cheek, after.cheek)[0]).toBeLessThan(4);
  // Neither the face around them nor what the box of the parts above says.
  await expect(
    people.getByRole("checkbox", { name: "Face" }),
  ).not.toBeChecked();
  expect(Math.max(...moved(before.forehead, after.forehead))).toBeLessThan(4);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a face can be retouched with a thumb", async ({ page }) => {
    await openFolder(page, [two], "/?workspace=effects");
    const plain = await settled(page, name);
    await page.getByRole("button", { name: "Change steps" }).tap();
    await page.getByRole("menuitem", { name: "Add lip color" }).tap();
    await expect(slider(page, "Makeup")).toBeVisible();
    await expect.poll(() => picture(page, name)).not.toBe(plain);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
