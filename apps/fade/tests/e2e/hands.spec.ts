import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { DrawnFaces, drawnPeople, DrawnSize } from "../testings/drawn-face";
import { AcrossStain, drawnHand, DrawnNails } from "../testings/drawn-hand";
import { addStep, colorsAt, openFolder, settled } from "../testings/folder";

/** Hands and their nails, each retouched with one press. */

// The models that find people and hands take a while on a slow machine.
test.describe.configure({ timeout: 300_000 });

const Cheeks = DrawnFaces.map(
  ({ x, y }) =>
    [(x + 60) / DrawnSize.width, (y + 60) / DrawnSize.height] as const,
);
const lightOf = ([red, green, blue]: Color) => (red + green + blue) / 3;
const spreadOf = (colors: readonly Color[]) => {
  const greens = colors.map(([, green]) => green);
  return Math.max(...greens) - Math.min(...greens);
};
const apart = (a: readonly Color[], b: readonly Color[]) =>
  Math.max(
    ...a.flatMap((color, at) =>
      color.map((value, i) => Math.abs(value - b[at]![i]!)),
    ),
  );
const darkest = (colors: readonly Color[]) => Math.min(...colors.map(lightOf));

test("a hand is smoothed and its nails are brighter, and faces stay", async ({
  page,
}) => {
  const file = await drawnHand(page);
  await openFolder(page, [file], "people");
  const look = async () => {
    await settled(page, file.name);
    const of = (places: Parameters<typeof colorsAt>[2]) =>
      colorsAt(page, file.name, places);
    return {
      stain: await of(AcrossStain),
      nails: await of(DrawnNails),
      cheeks: await of(Cheeks),
    };
  };
  const before = await look();
  await addStep(page, "Brighten nails");
  await expect
    .poll(async () => darkest((await look()).nails), { timeout: 180_000 })
    .toBeGreaterThan(darkest(before.nails) + 5);
  const polished = await look();
  expect(apart(polished.stain, before.stain)).toBeLessThan(4);

  await addStep(page, "Smooth hands");
  await expect
    .poll(async () => spreadOf((await look()).stain), { timeout: 60_000 })
    .toBeLessThan(spreadOf(before.stain) * 0.75);
  expect(apart((await look()).cheeks, before.cheeks)).toBeLessThan(4);
});

test("without a hand in the photo, the step says so", async ({ page }) => {
  const file = await drawnPeople(page);
  await openFolder(page, [file], "people");
  await settled(page, file.name);
  await addStep(page, "Smooth hands");
  await expect(
    page.getByText("No bare hand shows well enough to change it."),
  ).toBeVisible({ timeout: 180_000 });
});
