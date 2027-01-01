import type { Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { DrawnFaces, drawnPeople, DrawnSize } from "../testings/drawn-face";
import { drawnPicture } from "../testings/drawn-pictures";
import {
  colorsAt,
  openFolder,
  select,
  settled,
  unfold,
  versions,
} from "../testings/folder";

/** The skin of a body in the color of the face, on people drawn with cold necks. */

// The models that find people take a while on a slow machine.
test.describe.configure({ timeout: 300_000 });

/** So many pixels from between the eyes. */
const Places = { cheek: [60, 60], neck: [0, 245], wall: [270, -200] } as const;
const ColdNeck = "#a59b9c";

const of = (colors: readonly Color[], part: number) =>
  colors.slice(part * DrawnFaces.length, (part + 1) * DrawnFaces.length);

async function look(page: Page, name: string) {
  await settled(page, name);
  const colors = await colorsAt(
    page,
    name,
    Object.values(Places).flatMap(([x, y]) =>
      DrawnFaces.map(
        (face) =>
          [
            (face.x + x) / DrawnSize.width,
            (face.y + y) / DrawnSize.height,
          ] as const,
      ),
    ),
  );
  return { cheek: of(colors, 0), neck: of(colors, 1), wall: of(colors, 2) };
}

/** How much redder than blue, which a cold light takes away. */
const warmth = (colors: readonly Color[]) =>
  Math.min(...colors.map(([red, , blue]) => red - blue));
const apart = (a: readonly Color[], b: readonly Color[]) =>
  Math.max(
    ...a.flatMap((color, at) =>
      color.map((value, i) => Math.abs(value - b[at]![i]!)),
    ),
  );

const press = (page: Page) =>
  page.getByRole("button", { name: "Match body to face" });

test("cold skin below the jaw takes the color of the face", async ({
  page,
}) => {
  const file = await drawnPeople(page, undefined, ColdNeck);
  const empty = await drawnPicture(page, "paper", "empty.png");
  await openFolder(page, [file, empty], "people");
  await select(page, file.name);
  const before = await look(page, file.name);
  await unfold(page, "Skin and eyes");
  await press(page).click();
  await expect(page.getByText("2 people matched")).toBeVisible({
    timeout: 120_000,
  });
  await expect
    .poll(async () => warmth((await look(page, file.name)).neck), {
      timeout: 60_000,
    })
    .toBeGreaterThan(warmth(before.neck) + 25);
  const after = await look(page, file.name);
  expect(apart(after.cheek, before.cheek)).toBeLessThan(5);
  expect(apart(after.wall, before.wall)).toBeLessThan(5);
  // Both of them are one version.
  await expect(versions(page).first()).toContainText("Match body to face");
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect
    .poll(async () => apart((await look(page, file.name)).neck, before.neck))
    .toBeLessThan(3);

  await select(page, empty.name);
  await press(page).click();
  await expect(
    page.getByText("No face with skin of the body was found"),
  ).toBeVisible({ timeout: 120_000 });
});
