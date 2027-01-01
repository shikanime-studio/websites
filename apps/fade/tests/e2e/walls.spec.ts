import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button } from "../testings/controls";
import { drawnPicture } from "../testings/drawn-pictures";
import { drawnWall, Needed } from "../testings/drawn-wall";
import {
  colorsAt,
  openFolder,
  select,
  settled,
  slider,
  unfold,
  versions,
} from "../testings/folder";

/** Walls that lean in because the photo was taken from below. */

// The models that find people take a while on a slow machine.
test.describe.configure({ timeout: 240_000 });

const Across = Array.from({ length: 41 }, (_, i) => 0.1 + i * 0.02);

/** How much of a row near the top has the same colors as one further down. */
async function uprightness(page: Page, name: string) {
  await settled(page, name);
  const row = (down: number) =>
    colorsAt(
      page,
      name,
      Across.map((x) => [x, down] as const),
    );
  const [above, below] = [await row(0.15), await row(0.7)];
  const same = above.filter(([red], i) => Math.abs(red - below[i]![0]) < 40);
  return same.length / Across.length;
}

test("walls that lean in become upright with one press", async ({ page }) => {
  const wall = await drawnWall("wall.jpg");
  const empty = await drawnPicture(page, "leak", "empty.png");
  await openFolder(page, [empty, wall], "frame");
  await select(page, wall.name);
  const before = await uprightness(page, wall.name);
  expect(before).toBeLessThan(0.75);
  await unfold(page, "Lens");
  await button(page, "Straighten walls").click();
  await expect
    .poll(() => uprightness(page, wall.name), { timeout: 120_000 })
    .toBeGreaterThan(0.9);
  const moved = await slider(page, "Vertical perspective").getAttribute(
    "aria-valuenow",
  );
  expect(Number(moved)).toBeCloseTo(Needed, 1);
  // All of it is one change.
  await expect(versions(page)).toHaveCount(2);

  await select(page, empty.name);
  await button(page, "Straighten walls").click();
  await expect(page.getByText("No long straight lines to go by")).toBeVisible({
    timeout: 120_000,
  });
});
