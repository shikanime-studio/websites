import { expect, test } from "@playwright/test";
import {
  expectAccessible,
  expectKeyboard,
} from "@shikanime-studio/config/accessible-page";
import {
  enter,
  fixture,
  openFolder,
  openOnPhone,
  photo,
} from "../testings/folder";

/** Editing for everyone: without a mouse, and with less sight. */

const camera = fixture("_DSC0385.JPG");

for (const workspace of [
  "Library",
  "Crop",
  "Color",
  "People",
  "Repair",
  "Effects",
  "Export",
] as const) {
  test(`${workspace} is there for everyone`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFolder(page, [camera]);
    await enter(page, workspace);
    await expectAccessible(page);
    await expectKeyboard(page);
  });
}

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 800 },
    isMobile: true,
    hasTouch: true,
  });

  test("every workspace is there for everyone", async ({ page }) => {
    test.slow();
    await openFolder(page, [camera]);
    for (const workspace of [
      ...["Library", "Crop", "Color", "People", "Repair", "Effects", "Export"],
    ]) {
      await openOnPhone(page, workspace);
      await expectAccessible(page);
    }
  });
});

test("a spot is healed and moved with the keyboard alone", async ({ page }) => {
  await openFolder(page, [camera]);
  await page.getByRole("tab", { name: "Repair" }).press("Enter");
  const brush = page.locator('circle[aria-label^="New spot"]');
  const spot = page.locator('circle[aria-label="Spot 1"]');
  const middleOf = async (mark: typeof spot) => {
    const box = (await mark.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  await brush.focus();
  const start = await middleOf(brush);
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect
    .poll(async () => (await middleOf(brush)).x)
    .toBeGreaterThan(start.x);
  const place = await middleOf(brush);
  expect(place.y).toBeLessThan(start.y);
  await page.keyboard.press("Enter");

  await expect(spot).toBeVisible();
  const healed = await middleOf(spot);
  expect(Math.hypot(healed.x - place.x, healed.y - place.y)).toBeLessThan(2);
  await spot.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect
    .poll(async () => (await middleOf(spot)).y)
    .toBeGreaterThan(healed.y);
  // The arrow keys were for the spot, and the photo stays.
  await expect(photo(page, camera.name)).toBeVisible();
});
