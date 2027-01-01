import type { Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import { button } from "../testings/controls";
import {
  colorsAt,
  openFolder,
  openOnPhone,
  photo,
  unfold,
} from "../testings/folder";

/** Grading by a drag that starts on the photo, at the color to change. */

/** Red, green and blue beside each other, and a gray. */
const Bands: readonly Color[] = [
  [190, 60, 60],
  [60, 190, 60],
  [60, 60, 190],
  [120, 120, 120],
];
const Gray = 3;
const bands = bitmapFile(
  "bands.bmp",
  240,
  160,
  (x) => Bands[Math.floor(x / 60)]!,
);
const places = Bands.map((_, i) => [(i + 0.5) / 4, 0.5] as const);
const seen = (page: Page) => colorsAt(page, bands.name, places);

const spread = ([r, g, b]: Color) => Math.max(r, g, b) - Math.min(r, g, b);
const light = ([r, g, b]: Color) => r + g + b;

const tool = (page: Page) => button(page, "Drag to grade");
const choice = (page: Page, name: string) =>
  page
    .getByRole("radiogroup", { name: "What a drag changes" })
    .getByRole("radio", { name, exact: true });

async function middleOf(page: Page, band: number) {
  const box = (await photo(page, bands.name).boundingBox())!;
  return {
    x: box.x + (box.width * (band + 0.5)) / 4,
    y: box.y + box.height / 2,
  };
}

/** Press a band and drag from there, in pixels of the page. */
async function dragFrom(page: Page, band: number, across: number, up: number) {
  const { x, y } = await middleOf(page, band);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + across, y - up, { steps: 5 });
  await page.mouse.up();
}

const others = (colors: readonly Color[], band: number) =>
  colors.filter((_, i) => i !== band);

test("a drag changes the color under it, and no other", async ({ page }) => {
  const band = await generated("band", fc.integer({ min: 0, max: 2 }));
  await openFolder(page, [bands]);
  await tool(page).click();

  await choice(page, "Saturation").click();
  await dragFrom(page, band, 0, -120);
  await expect
    .poll(async () => spread((await seen(page))[band]!))
    .toBeLessThan(spread(Bands[band]!) - 30);
  expect(others(await seen(page), band)).toEqual(others(Bands, band));

  // To the right is more, as on a slider: it gets back what it lost.
  await dragFrom(page, band, 120, 0);
  await expect.poll(() => seen(page)).toEqual(Bands);

  await choice(page, "Brightness").click();
  await dragFrom(page, band, 0, 120);
  await expect
    .poll(async () => light((await seen(page))[band]!))
    .toBeGreaterThan(light(Bands[band]!) + 20);
  expect(others(await seen(page), band)).toEqual(others(Bands, band));
});

test("a drag bends the tones, and turns the wheels its own way", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await page.keyboard.press("t");
  await expect(tool(page)).toHaveAttribute("aria-pressed", "true");

  await expect(choice(page, "Tone")).toBeChecked();
  await dragFrom(page, Gray, 0, 60);
  await expect
    .poll(async () => (await seen(page))[Gray]![0])
    .toBeGreaterThan(Bands[Gray]![0] + 30);
  await dragFrom(page, Gray, 0, -60);
  await expect.poll(() => seen(page)).toEqual(Bands);

  // Red is up and a little to the left, as on the vectorscope.
  await choice(page, "Wheels").click();
  await dragFrom(page, Gray, 0, 80);
  await expect
    .poll(async () => {
      const [r, g, b] = (await seen(page))[Gray]!;
      return r - Math.max(g, b);
    })
    .toBeGreaterThan(10);

  await page.keyboard.press("v");
  await expect(tool(page)).toHaveAttribute("aria-pressed", "false");
  await expect(choice(page, "Hue")).toBeHidden();
});

test("the cursor of a drag shows the color before and now", async ({
  page,
}) => {
  const band = await generated("band", fc.integer({ min: 0, max: 2 }));
  const up = await generated("up", fc.integer({ min: 40, max: 70 }));
  await openFolder(page, [bands]);
  await tool(page).click();
  await choice(page, "Brightness").click();
  const { x, y } = await middleOf(page, band);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - up, { steps: 5 });

  const cursor = page.locator("[data-drop]");
  await expect
    .poll(async () => light((await seen(page))[band]!))
    .toBeGreaterThan(light(Bands[band]!) + 20);
  const now = (await seen(page))[band]!;
  await expect(cursor.locator("span").first()).toHaveCSS(
    "background-color",
    `rgb(${Bands[band]!.join(", ")})`,
  );
  await expect(cursor.locator("span").last()).toHaveCSS(
    "background-color",
    `rgb(${now.join(", ")})`,
  );
  const box = (await cursor.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - x)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - (y - up))).toBeLessThan(2);

  await page.mouse.up();
  await expect(cursor).toBeHidden();
});

test("a gray has no hue to change, and the photo says so", async ({ page }) => {
  await openFolder(page, [bands]);
  await tool(page).click();
  await choice(page, "Hue").click();
  const { x, y } = await middleOf(page, Gray);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(page.getByText("A gray has no hue")).toBeVisible();
  await page.mouse.move(x, y - 50, { steps: 3 });
  await page.mouse.up();
  await expect(page.getByText("A gray has no hue")).toBeHidden();
  expect(await seen(page)).toEqual(Bands);
});

test("the pipette of a curve takes the same tool for it", async ({ page }) => {
  await openFolder(page, [bands]);
  await unfold(page, "Color mixer");
  await page
    .getByRole("radiogroup", { name: "Color mixer group" })
    .getByRole("radio", { name: "Saturation", exact: true })
    .click();
  const pipette = page
    .getByRole("group", { name: "Points: Hue vs Saturation" })
    .getByRole("button", { name: "Pick from the photo" });
  await pipette.click();
  await expect(tool(page)).toHaveAttribute("aria-pressed", "true");
  await expect(choice(page, "Saturation")).toBeChecked();
  await choice(page, "Tone").click();
  await expect(pipette).toHaveAttribute("aria-pressed", "false");
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("a finger grades on the photo beside the color tools", async ({
    page,
  }) => {
    await openFolder(page, [bands]);
    await openOnPhone(page, "Color");
    await tool(page).click();
    await page.getByRole("combobox", { name: "What a drag changes" }).click();
    await page.getByRole("option", { name: "Saturation" }).click();
    const from = await middleOf(page, 0);
    const client = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      touchPoints: Array<{ x: number; y: number }>,
    ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [from]);
    for (let i = 1; i <= 6; i++) {
      await touch("touchMove", [{ x: from.x + i * 20, y: from.y }]);
    }
    await touch("touchEnd", []);
    await expect
      .poll(async () => spread((await seen(page))[0]!))
      .toBeGreaterThan(spread(Bands[0]!) + 20);
    // A swipe that grades goes to no other photo, and nothing is cut off.
    await expect(photo(page, bands.name)).toBeVisible();
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(wide).toBeLessThanOrEqual(320);
  });
});
