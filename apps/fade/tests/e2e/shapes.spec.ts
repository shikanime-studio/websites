import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { bitmapFile } from "../testings/chart";
import { button } from "../testings/controls";
import {
  addStep,
  colorsAt,
  enter,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "../testings/folder";

/** Pulling at the shape of a mask over the photo, and seeing what it covers. */

const gray = bitmapFile("gray.bmp", 600, 400, () => [90, 90, 90]);
const { name } = gray;

type Place = readonly [number, number];

const part = (page: Page, of: string) =>
  page.locator(`[data-part="${of}"]`).first();
const share = (min: number, max: number) =>
  fc
    .integer({ min: Math.round(min * 100), max: Math.round(max * 100) })
    .map((n) => n / 100);

async function onPage(page: Page, [x, y]: Place): Promise<Place> {
  const box = (await photo(page, name).boundingBox())!;
  return [box.x + x * box.width, box.y + y * box.height];
}

/** Where a dot is on the page: it is round, and in the middle of its box. */
async function placeOf(page: Page, of: string): Promise<Place> {
  const { x, y, width, height } = (await part(page, of).boundingBox())!;
  return [x + width / 2, y + height / 2];
}

async function drag(page: Page, from: Place, to: Place) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.up();
}

const valueOf = async (page: Page, label: string) =>
  Number(await slider(page, label).getAttribute("aria-valuenow"));
/** A pixel of the page is this much of the photo at most. */
const Near = 0.01;
const expectValue = (page: Page, label: string, wanted: number, near = Near) =>
  expect
    .poll(async () => Math.abs((await valueOf(page, label)) - wanted))
    .toBeLessThan(near);

const redness = async (page: Page, at: Place) => {
  const [[r, g, b]] = (await colorsAt(page, name, [at])) as [
    readonly [number, number, number],
  ];
  return r - Math.max(g, b);
};
const isVeiled = (page: Page, at: Place, wanted: boolean) =>
  expect.poll(async () => (await redness(page, at)) > 30).toBe(wanted);
const isLit = (page: Page, at: Place, wanted: boolean) =>
  expect
    .poll(async () => (await colorsAt(page, name, [at]))[0]![0] > 100)
    .toBe(wanted);

const Middle: Place = [0.5, 0.5];

test.beforeEach(({ page }) => openFolder(page, [gray]));

test("a radial mask is moved, stretched, enlarged and turned on the photo", async ({
  page,
}) => {
  await addStep(page, "Radial gradient");
  await press(page, "Softness", "Home");
  await press(page, "Exposure", "ArrowRight", 20);
  await isLit(page, Middle, true);

  const x = await generated("center x", share(0.3, 0.4));
  const y = await generated("center y", share(0.55, 0.65));
  await drag(page, await placeOf(page, "center"), await onPage(page, [x, y]));
  await expectValue(page, "Center X", x);
  await expectValue(page, "Center Y", y);
  await isLit(page, [x, y], true);
  // To the right of the middle was lit before, and is too far away now.
  await isLit(page, [0.7, 0.4], false);

  // Its height is 0.35 of the photo's, and the photo is 1.5 times as wide.
  const wide = await generated("stretch", share(1.3, 1.7));
  const right = x + (0.35 * wide) / 1.5;
  await drag(
    page,
    await placeOf(page, "right"),
    await onPage(page, [right, y]),
  );
  await expectValue(page, "Stretch", wide, 0.03);
  await expectValue(page, "Size", 0.35);
  await isLit(page, [right - 0.03, y], true);
  await isLit(page, [right + 0.03, y], false);

  // A quarter turn, and what was wide is high.
  const box = (await photo(page, name).boundingBox())!;
  const [centerX, centerY] = await placeOf(page, "center");
  await drag(page, await placeOf(page, "turn"), [
    centerX + box.height * 0.45,
    centerY,
  ]);
  await expectValue(page, "Angle", 90, 1);
  await isLit(page, [right - 0.03, y], false);
  await isLit(page, [x, y - 0.35 * wide + 0.05], true);

  // By its edge, all of it at once, where there is no dot in the way.
  const size = await generated("size", share(0.2, 0.25));
  const on = (size: number): Place => [
    centerX - size * box.height * Math.SQRT1_2,
    centerY - size * wide * box.height * Math.SQRT1_2,
  ];
  await drag(page, on(0.35), on(size));
  await expectValue(page, "Size", size, 0.02);
  await expectValue(page, "Stretch", wide, 0.03);

  // It is an edit like any other.
  await expect(versions(page)).not.toHaveCount(1);
  await button(page, "Original").click();
  await isLit(page, [x, y], false);
  await expect(part(page, "center")).toHaveCount(0);
});

test("a linear mask is moved, softened and turned on the photo", async ({
  page,
}) => {
  await addStep(page, "Linear gradient");
  await press(page, "Exposure", "ArrowRight", 20);

  // Its lines are across the photo: any place of them will do.
  const position = await generated("position", share(0.4, 0.6));
  await drag(
    page,
    await onPage(page, [0.4, 0.5]),
    await onPage(page, [0.4, position]),
  );
  await expectValue(page, "Position", position);
  const softness = await generated("softness", share(0.1, 0.3));
  await drag(
    page,
    await onPage(page, [0.4, position + 0.25]),
    await onPage(page, [0.4, position + softness / 2]),
  );
  await expectValue(page, "Softness", softness, 0.02);
  await isLit(page, [0.9, position - softness / 2 - 0.05], true);
  await isLit(page, [0.9, position + softness / 2 + 0.05], false);

  // Half way around: the other end is at the left now.
  const [x, y] = await placeOf(page, "middle");
  await drag(page, await placeOf(page, "turn"), [x, y - 120]);
  await expectValue(page, "Angle", 90, 1);
  await isLit(page, [0.9, position], true);
  await isLit(page, [0.1, position], false);
});

test("the photo shows what a step covers", async ({ page }) => {
  const Corner: Place = [0.03, 0.03];
  // For a moment as it is added, and then only while something points at it.
  await addStep(page, "Radial gradient");
  await isVeiled(page, Middle, true);
  await isVeiled(page, Corner, false);
  await isVeiled(page, Middle, false);
  await expect(part(page, "center")).toBeVisible();
  await part(page, "center").hover();
  await isVeiled(page, [0.4, 0.4], true);
  await isVeiled(page, Corner, false);
  await page.mouse.move(0, 0);
  await isVeiled(page, Middle, false);
  await press(page, "Exposure", "ArrowRight", 10);
  await isVeiled(page, Middle, false);

  await page.keyboard.press("o");
  await isVeiled(page, Middle, true);
  const shown = page
    .getByRole("group", { name: "Zoom" })
    .getByRole("button", { name: "Show mask" });
  await expect(shown).toHaveAttribute("aria-pressed", "true");
  await shown.click();
  await isVeiled(page, Middle, false);

  // Another step is pointed at in the graph, and chosen on the photo.
  await button(page, "Global").click();
  await expect(shown).toBeDisabled();
  await button(page, "Radial 1").hover();
  await isVeiled(page, Middle, true);
  await isVeiled(page, Corner, false);
  await button(page, "Global").hover();
  await isVeiled(page, Middle, false);
  await expect(part(page, "center")).toHaveCount(0);
  await button(page, "Edit Radial 1").click();
  await expect(part(page, "center")).toBeVisible();
  await expect(button(page, "Radial 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // A step that is hidden has no place on the photo.
  await button(page, "Hide Radial 1").click();
  await expect(part(page, "center")).toHaveCount(0);
});

test("all that is drawn over the photo can be put away, and comes back", async ({
  page,
}) => {
  const bar = page.getByRole("group", { name: "Zoom" });
  const marks = bar.getByRole("button", { name: "Show overlays" });
  const mask = bar.getByRole("button", { name: "Show mask" });
  const isOn = (toggle: typeof marks, wanted: boolean) =>
    expect(toggle).toHaveAttribute("aria-pressed", String(wanted));
  await expect(marks).toBeDisabled();

  await addStep(page, "Radial gradient");
  await press(page, "Exposure", "ArrowRight", 10);
  await mask.click();
  await isVeiled(page, Middle, true);
  await marks.click();
  await isOn(marks, false);
  await isOn(mask, false);
  await isVeiled(page, Middle, false);
  await expect(part(page, "center")).toHaveCount(0);

  // The sliders go on without them, and the step still does what it did.
  const before = await valueOf(page, "Size");
  await press(page, "Size", "ArrowRight", 2);
  expect(await valueOf(page, "Size")).toBeGreaterThan(before);
  await isLit(page, Middle, true);
  await isOn(marks, false);

  await page.keyboard.press("Shift+o");
  await isOn(marks, true);
  await isVeiled(page, Middle, true);
  await expect(part(page, "center")).toBeVisible();

  // A new shape has to be seen to be placed.
  await page.keyboard.press("Shift+o");
  await expect(part(page, "center")).toHaveCount(0);
  await addStep(page, "Linear gradient");
  await isOn(marks, true);
  await expect(part(page, "middle")).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  await page
    .getByRole("navigation", { name: "Workspaces" })
    .getByRole("button", { name: "Color" })
    .click();
  await expect(part(page, "middle")).toBeVisible();
  await marks.click();
  await expect(part(page, "middle")).toHaveCount(0);
  await expect(marks).toBeInViewport({ ratio: 1 });
  // The hand brings the rest of the bar, and all of it fits.
  await page.keyboard.press("h");
  await expect(button(page, "Full size")).toBeInViewport({ ratio: 1 });
  await expect(bar).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("v");
  await marks.click();
  await expect(part(page, "middle")).toBeVisible();
});

test("a shape stays under the pointer in a turned, zoomed photo", async ({
  page,
}) => {
  await enter(page, "Frame");
  await button(page, "Turn right").click();
  await enter(page, "Color");
  await expect
    .poll(async () => {
      const { width, height } = (await photo(page, name).boundingBox())!;
      return height > width;
    })
    .toBe(true);
  await addStep(page, "Radial gradient");
  await button(page, "Zoom in").click();
  const from = await placeOf(page, "center");
  const by = await generated("way", fc.integer({ min: 30, max: 60 }));
  await drag(page, from, [from[0] + by, from[1] - by]);
  await expect
    .poll(async () => {
      const [x, y] = await placeOf(page, "center");
      return Math.hypot(x - from[0] - by, y - from[1] + by);
    })
    .toBeLessThan(2);
  // To the right and up on the page is up and to the left in the photo.
  expect(await valueOf(page, "Center X")).toBeLessThan(0.5);
  expect(await valueOf(page, "Center Y")).toBeLessThan(0.5);
});

test("the hand moves the photo by a shape, and the arrow moves the shape", async ({
  page,
}) => {
  await addStep(page, "Radial gradient");
  const tool = (name: string) =>
    page.getByRole("group", { name: "Zoom" }).getByRole("button", { name });
  const isInUse = (name: string) =>
    expect(tool(name)).toHaveAttribute("aria-pressed", "true");
  const by = await generated("way", fc.integer({ min: 30, max: 60 }));
  const dragCenter = async () => {
    const from = await placeOf(page, "center");
    const to: Place = [from[0] + by, from[1] - by];
    await drag(page, from, to);
    await expect
      .poll(async () => {
        const [x, y] = await placeOf(page, "center");
        return Math.hypot(x - to[0], y - to[1]);
      })
      .toBeLessThan(2);
  };
  const middle = () => onPage(page, Middle);

  await isInUse("Select");
  await page.keyboard.press("h");
  await isInUse("Move the photo");
  const start = await middle();
  await dragCenter();
  expect((await middle())[0]).toBeCloseTo(start[0] + by, 0);
  await expectValue(page, "Center X", 0.5);

  await page.keyboard.press("v");
  await isInUse("Select");
  const moved = await middle();
  await dragCenter();
  expect(await middle()).toEqual(moved);
  expect(await valueOf(page, "Center X")).toBeGreaterThan(0.5);
});

test("a finger moves a shape, and not the photo", async ({ page }) => {
  await addStep(page, "Radial gradient");
  const [x, y] = await placeOf(page, "center");
  const devtools = await page.context().newCDPSession(page);
  const touch = (type: "End" | "Move" | "Start", at?: Place) =>
    devtools.send("Input.dispatchTouchEvent", {
      type: `touch${type}`,
      touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
    });
  // Not quite on it, as a finger is.
  await touch("Start", [x + 10, y + 8]);
  for (const by of [20, 40, 60]) await touch("Move", [x + 10 + by, y + 8]);
  // What it covers shows while it is held.
  await isVeiled(page, [0.4, 0.4], true);
  await touch("End");
  await isVeiled(page, [0.4, 0.4], false);
  await expect
    .poll(async () => Math.abs((await placeOf(page, "center"))[0] - x - 60))
    .toBeLessThan(2);
  await expect(photo(page, name)).toBeVisible();
});
