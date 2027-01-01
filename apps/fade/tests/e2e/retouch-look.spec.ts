import type { Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { button } from "../testings/controls";
import { DrawnFaces, drawnPeople, DrawnSize } from "../testings/drawn-face";
import {
  addStep,
  colorsAt,
  openFolder,
  photo,
  press,
  settled,
} from "../testings/folder";

/** Retouching of people that is saved, and given to others, on drawn people. */

/** So many pixels from between the eyes. */
const Hair = [0, -165] as const;
const Wall = [270, -200] as const;
const Files = ["one.png", "two.png"] as const;
const [one, two] = Files;

const placesOf = ([x, y]: readonly [number, number]) =>
  DrawnFaces.map(
    (face) =>
      [
        (face.x + x) / DrawnSize.width,
        (face.y + y) / DrawnSize.height,
      ] as const,
  );
async function colorsOf(page: Page, name: string) {
  await settled(page, name);
  const colors = await colorsAt(page, name, [
    ...placesOf(Hair),
    ...placesOf(Wall),
  ]);
  return { hair: colors.slice(0, 2), wall: colors.slice(2) };
}
const apart = (a: readonly Color[], b: readonly Color[]) =>
  a.map((color, who) =>
    Math.max(...color.map((value, i) => Math.abs(value - b[who]![i]!))),
  );

test("retouching of people is saved as a preset, and made weaker as one", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const { bytes } = await drawnPeople(page);
  await openFolder(
    page,
    Files.map((name) => ({ name, bytes })),
    "effects",
  );
  const before = await colorsOf(page, one);
  await addStep(page, "Change hair color");
  const hairMoved = async (name: string) => {
    const { hair } = await colorsOf(page, name);
    return Math.min(...apart(hair, before.hair));
  };
  await expect
    .poll(() => hairMoved(one), { timeout: 120_000 })
    .toBeGreaterThan(8);
  const by = await hairMoved(one);

  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  const presets = page.getByRole("list", { name: "Presets", exact: true });
  await presets.getByRole("button", { name: "Save this" }).click();
  const window = page.getByRole("dialog", { name: "Save as preset" });
  await window.getByRole("textbox", { name: "Name" }).fill("Red hair");
  await expect(window.getByRole("checkbox", { name: /hair/i })).toBeChecked();
  await button(page, "Save preset").click();
  await expect(window).toBeHidden();

  await page.getByRole("button", { name: `Select ${two}` }).click();
  await expect(photo(page, two)).toBeVisible();
  await presets.getByRole("button", { name: "Red hair", exact: true }).click();
  await expect
    .poll(async () => Math.abs((await hairMoved(two)) - by), {
      timeout: 120_000,
    })
    .toBeLessThan(4);
  const { wall } = await colorsOf(page, two);
  expect(Math.max(...apart(wall, before.wall))).toBeLessThan(3);

  await press(page, "Strength", "Home");
  await expect.poll(() => hairMoved(two)).toBeLessThan(2);
});
