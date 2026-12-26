import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { colorsAt, fixture, openFolder, photo, versions } from "./folder";

/** Covering spots of a photo. */

const { name, bytes } = fixture("_DSC0385.JPG");

/** On the pale dress, and in the black beside it. */
const Spot = [0.5, 0.36] as const;
const Dark = [0.1, 0.1] as const;

const brightness = async (page: Page, [x, y]: readonly [number, number]) => {
  const [color] = await colorsAt(page, name, [[x, y]]);
  return color![0] + color![1] + color![2];
};

/** Where a place in the photo is on the page. */
async function placeOf(page: Page, [x, y]: readonly [number, number]) {
  const box = (await photo(page, name).boundingBox())!;
  return [box.x + x * box.width, box.y + y * box.height] as const;
}
const mark = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });
const circle = (page: Page, label: string) =>
  page.locator(`circle[aria-label="${label}"]`);

async function drag(
  page: Page,
  label: string,
  to: readonly [number, number],
) {
  const box = (await circle(page, label).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, [{ name, bytes }], "/?workspace=frame");
  await page.getByRole("button", { name: "Heal spots" }).click();
});

test("a spot is covered by a place that can be moved", async ({ page }) => {
  const before = await brightness(page, Spot);
  const far = await brightness(page, [0.8, 0.8]);
  expect(before).toBeGreaterThan(200);
  await page.mouse.click(...(await placeOf(page, Spot)));
  await expect(circle(page, "Spot 1")).toBeVisible();
  await expect(circle(page, "Source of spot 1")).toBeVisible();

  // Copied from the dark, the spot is dark.
  await page
    .getByRole("switch", { name: "Copy without matching colors" })
    .click();
  await drag(page, "Source of spot 1", await placeOf(page, Dark));
  await expect.poll(() => brightness(page, Spot)).toBeLessThan(60);
  // Matched to its surroundings, it is not.
  await page
    .getByRole("switch", { name: "Copy without matching colors" })
    .click();
  await expect.poll(() => brightness(page, Spot)).toBeGreaterThan(150);
  expect(await brightness(page, [0.8, 0.8])).toBe(far);

  // Its place on the photo is healed no longer once the spot has moved on.
  await drag(page, "Spot 1", await placeOf(page, [0.2, 0.9]));
  await expect.poll(() => brightness(page, Spot)).toBe(before);
  await expect(page.getByRole("list", { name: "Spots" })).toContainText(
    "Spot 1",
  );
});

test("spots are added, removed and undone, also up close", async ({ page }) => {
  const before = await brightness(page, Spot);
  await page.keyboard.press("z");
  await expect(
    page.getByRole("status", { name: "Zoom level" }),
  ).toHaveText("100%");
  // Moving the photo is not a click.
  await page.mouse.move(...(await placeOf(page, [0.5, 0.5])));
  await page.mouse.wheel(0, -60);
  await expect(circle(page, "Spot 1")).toHaveCount(0);

  for (const at of [Spot, [0.6, 0.5]] as const) {
    await page.mouse.click(...(await placeOf(page, at)));
  }
  await expect(circle(page, "Spot 2")).toBeVisible();
  const box = (await circle(page, "Spot 1").boundingBox())!;
  const [spotX, spotY] = await placeOf(page, Spot);
  expect(Math.abs(box.x + box.width / 2 - spotX)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - spotY)).toBeLessThan(2);

  await circle(page, "Spot 2").focus();
  await page.keyboard.press("Delete");
  await expect(circle(page, "Spot 2")).toHaveCount(0);
  await page.getByRole("button", { name: "Remove spot 1" }).click();
  await expect(circle(page, "Spot 1")).toHaveCount(0);
  await expect.poll(() => brightness(page, Spot)).toBe(before);

  await page.mouse.click(...(await placeOf(page, Spot)));
  await expect(versions(page).filter({ hasText: "Heal" })).not.toHaveCount(0);
  await mark(page, "Done healing").click();
  await expect(circle(page, "Spot 1")).toHaveCount(0);
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect.poll(() => brightness(page, Spot)).toBe(before);
});

test("what is painted over is covered, and moves as one", async ({ page }) => {
  // Across the dress, on both sides of its middle.
  const path = [[0.44, 0.34], [0.5, 0.36], [0.56, 0.4]] as const;
  const levels = () => Promise.all(path.map((at) => brightness(page, at)));
  const before = await levels();
  await page
    .getByRole("switch", { name: "Copy without matching colors" })
    .click();
  await page.mouse.move(...(await placeOf(page, path[0])));
  await page.mouse.down();
  for (const at of path.slice(1)) {
    await page.mouse.move(...(await placeOf(page, at)), { steps: 6 });
  }
  await page.mouse.up();
  const painted = page.locator("path[aria-label='Spot 1']");
  const source = page.locator("path[aria-label='Source of spot 1']");
  await expect(painted).toBeVisible();

  // Covered with the black beside it, all of the stroke is dark.
  const [fromX, fromY] = await source.evaluate((element) => {
    const mark = element as SVGPathElement;
    const { x, y } = mark.getPointAtLength(0);
    const at = new DOMPoint(x, y).matrixTransform(mark.getScreenCTM()!);
    return [at.x, at.y] as const;
  });
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move(...(await placeOf(page, Dark)), { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.max(...(await levels())))
    .toBeLessThan(90);

  // It is one spot, and goes as one.
  await expect(circle(page, "Spot 2")).toHaveCount(0);
  await painted.focus();
  await page.keyboard.press("Delete");
  await expect(painted).toHaveCount(0);
  await expect.poll(levels).toEqual(before);
});
