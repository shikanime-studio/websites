import type { Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { button, listedPhoto } from "../testings/controls";
import { DrawnFaces, drawnPeople, DrawnSize } from "../testings/drawn-face";
import { drawnPicture } from "../testings/drawn-pictures";
import {
  choose,
  colorsAt,
  enter,
  enterLibrary,
  openFolder,
  select,
  settled,
  versions,
} from "../testings/folder";

/** The same backdrop in all photos, on drawn people before two walls. */

/** So many pixels from between the eyes. */
const Wall = [270, -200] as const;
const Skin = [0, 45] as const;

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
    ...placesOf(Wall),
    ...placesOf(Skin),
  ]);
  return { wall: colors.slice(0, 2), skin: colors.slice(2) };
}
const apart = (a: readonly Color[], b: readonly Color[]) =>
  Math.max(
    ...a.flatMap((color, at) =>
      color.map((value, i) => Math.abs(value - b[at]![i]!)),
    ),
  );

test("the backdrop of one photo is given to others, and nobody changes", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const grey = await drawnPeople(page);
  const warm = await drawnPeople(page, ["#8a8377", "#5f594f"]);
  const [one, two] = ["one.png", "two.png"] as const;
  await openFolder(
    page,
    [
      { name: one, bytes: grey.bytes },
      { name: two, bytes: warm.bytes },
    ],
    "effects",
  );
  const wanted = await colorsOf(page, one);
  await select(page, two);
  const before = await colorsOf(page, two);
  await select(page, one);

  await enterLibrary(page, "Match colors");
  await listedPhoto(page, two).click({ modifiers: ["Shift"] });
  await choose(page, "What to match", "Backdrop");
  await button(page, "Match 1 other photo").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status", { name: "Match result" })).toHaveText(
    "Matched 1 photo",
    { timeout: 120_000 },
  );
  await expect(button(page, "Match 1 other photo")).toBeFocused();
  // Only that one: with several chosen, a press leaves one out.
  await page.keyboard.press("Escape");
  await select(page, two);
  await enter(page, "Color");
  await expect(versions(page).first()).toContainText("Match backdrop");
  const far = apart(before.wall, wanted.wall);
  await expect
    .poll(async () => apart((await colorsOf(page, two)).wall, wanted.wall), {
      timeout: 120_000,
    })
    .toBeLessThan(far / 3);
  const { skin } = await colorsOf(page, two);
  expect(apart(skin, before.skin)).toBeLessThan(4);
});

test("a photo without people has no backdrop to give", async ({ page }) => {
  test.setTimeout(300_000);
  const people = await drawnPeople(page);
  const empty = await drawnPicture(page, "paper", "empty.png");
  const two = "two.png";
  await openFolder(
    page,
    [empty, { name: two, bytes: people.bytes }],
    "effects",
  );
  await select(page, empty.name);
  await enterLibrary(page, "Match colors");
  await listedPhoto(page, two).click({ modifiers: ["Shift"] });
  await choose(page, "What to match", "Backdrop");
  await button(page, "Match 1 other photo").click();
  await expect(page.getByRole("status", { name: "Match result" })).toHaveText(
    "Matched 0 photos. 1 photo could not be matched",
    { timeout: 120_000 },
  );
});
