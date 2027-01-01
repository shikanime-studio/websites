import type { Locator, Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { bitmapFile, grayRamp } from "../testings/chart";
import {
  colorsAt,
  enter,
  openFolder,
  photo,
  picture,
  slider,
  versions,
} from "../testings/folder";

/** Wheels and curves, by dragging them over photos that are known. */

/** Red, green and blue beside each other, and a gray. */
const Bands: readonly Color[] = [
  [190, 60, 60],
  [60, 190, 60],
  [60, 60, 190],
  [120, 120, 120],
];
const bands = bitmapFile(
  "bands.bmp",
  240,
  160,
  (x) => Bands[Math.floor(x / 60)]!,
);

/** Drag from the middle to a place, as fractions of the width and height. */
async function drag(page: Page, target: Locator, x: number, y: number) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y, {
    steps: 4,
  });
  await page.mouse.up();
}

const wheel = (page: Page, name: string) =>
  page.getByRole("img", { name: `${name} wheel`, exact: true });

const spread = ([r, g, b]: Color) => Math.max(r, g, b) - Math.min(r, g, b);

test("a wheel pulls its part of the tones towards a hue", async ({ page }) => {
  const { name } = grayRamp;
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  const plain = await picture(page, name);
  const tones = async () => {
    const [black, middle, white] = await colorsAt(page, name, [
      ...([
        [0, 0.5],
        [0.5, 0.5],
        [1, 0.5],
      ] as const),
    ]);
    return { black: black!, middle: middle!, white: white! };
  };

  // Up is red, as on the vectorscope.
  await drag(page, wheel(page, "Lift"), 0.45, 0.1);
  await expect
    .poll(async () => spread((await tones()).black))
    .toBeGreaterThan(20);
  const lifted = await tones();
  expect(lifted.black[0]).toBeGreaterThan(lifted.black[2] + 20);
  expect(lifted.white).toEqual([255, 255, 255]);
  // Its sliders came up with it, and say the same.
  await expect(slider(page, "Lift amount")).toHaveAttribute(
    "aria-valuenow",
    /0\.[78]/,
  );
  await expect(versions(page).first()).toContainText("Lift");
  await wheel(page, "Lift").dblclick();
  await expect.poll(() => picture(page, name)).toBe(plain);

  // Down to the right is blue.
  await drag(page, wheel(page, "Gain"), 0.9, 0.55);
  await expect
    .poll(async () => spread((await tones()).middle))
    .toBeGreaterThan(20);
  const gained = await tones();
  expect(gained.middle[2]).toBeGreaterThan(gained.middle[0] + 20);
  expect(gained.black).toEqual([0, 0, 0]);
  await wheel(page, "Gain").dblclick();
  await expect.poll(() => picture(page, name)).toBe(plain);
});

test("the bar under a wheel makes its tones brighter", async ({ page }) => {
  const { name } = grayRamp;
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  // The second wheel is gamma: it leaves both ends alone.
  await drag(page, page.locator("[data-level]").nth(1), 0.75, 0.5);
  await expect(slider(page, "Gamma brightness")).toHaveAttribute(
    "aria-valuenow",
    /^0\.5/,
  );
  const at = [
    [0, 0.5],
    [0.5, 0.5],
    [1, 0.5],
  ] as const;
  await expect
    .poll(async () => (await colorsAt(page, name, at))[1]![0])
    .toBeGreaterThan(145);
  const [black, , white] = await colorsAt(page, name, at);
  expect(black).toEqual([0, 0, 0]);
  expect(white).toEqual([255, 255, 255]);
});

test("a point of the curve over hues changes that hue only", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await enter(page, "Color");
  const places = Bands.map((_, i) => [(i + 0.5) / 4, 0.5] as const);
  await page
    .getByRole("radiogroup", { name: "Color mixer group" })
    .getByRole("radio", { name: "Saturation", exact: true })
    .click();
  const plot = page.getByRole("group", {
    name: "Hue vs Saturation",
    exact: true,
  });
  const point = plot.locator("[data-knot=greenSaturation] circle").last();
  await point.scrollIntoViewIfNeeded();
  const [from, box] = [
    (await point.boundingBox())!,
    (await plot.boundingBox())!,
  ];
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, box.y + box.height, {
    steps: 4,
  });
  await page.mouse.up();
  await expect(slider(page, "Green saturation")).toHaveAttribute(
    "aria-valuenow",
    "-1",
  );
  await expect
    .poll(async () => spread((await colorsAt(page, bands.name, places))[1]!))
    .toBeLessThan(2);
  const [red, , blue, gray] = await colorsAt(page, bands.name, places);
  expect([red, blue, gray]).toEqual([Bands[0], Bands[2], Bands[3]]);
});

test("the color under the pointer is marked on the curves", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await enter(page, "Color");
  const plot = page.getByRole("group", { name: "Hue vs Hue", exact: true });
  const mark = plot.locator("[data-mark]");
  const box = (await page
    .locator(`canvas[aria-label="${bands.name}"]`)
    .boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
  // Green is a third of the way.
  await expect(mark).toHaveAttribute("d", /^M33\.3/);
  // A gray has no hue, but it has a brightness.
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2);
  await expect(mark).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Tone curve" }).locator("[data-mark]"),
  ).toHaveAttribute("d", /^M47\.0/);
});

test("a curve over hues bends at a point put between its colors", async ({
  page,
}) => {
  await openFolder(page, [bands]);
  await enter(page, "Color");
  const places = Bands.map((_, i) => [(i + 0.5) / 4, 0.5] as const);
  const plain = await picture(page, bands.name);
  await page
    .getByRole("radiogroup", { name: "Color mixer group" })
    .getByRole("radio", { name: "Saturation", exact: true })
    .click();
  const plot = page.getByRole("group", {
    name: "Hue vs Saturation",
    exact: true,
  });
  const points = plot.getByRole("slider");
  await expect(points).toHaveCount(8);
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const at = (hue: number) => box.x + (box.width * (hue / 3.6 + 4)) / 108;
  // Between green and aqua, towards green, and down to gray.
  const pressed = await generated("hue", fc.integer({ min: 140, max: 160 }));
  await page.mouse.move(at(pressed), box.y + box.height / 2);
  await page.mouse.down();
  await expect(points).toHaveCount(9);
  await page.mouse.move(at(pressed), box.y + box.height, { steps: 4 });
  await page.mouse.up();
  const point = page.getByRole("slider", { name: "Point 5 of 9" });
  await expect(point).toHaveAttribute("aria-valuenow", "-1");
  await expect(point).toHaveAttribute("aria-valuetext", /^At 1\d\d°, -1\.00$/);
  // No band has that hue, and it is kept from those that are there.
  expect(await colorsAt(page, bands.name, places)).toEqual(Bands);

  // With the keyboard it goes no further than the point of green.
  for (let i = 0; i < 2; i++) await point.press("Shift+ArrowLeft");
  await expect(point).toHaveAttribute("aria-valuetext", /^At 12[5-8]°/);
  await point.press("Delete");
  await expect(points).toHaveCount(8);
  await expect.poll(() => picture(page, bands.name)).toBe(plain);
});

test("a color picked from the photo gets a point on a curve", async ({
  page,
}) => {
  // Far enough from the points of green and aqua to have room on both sides.
  const hue = await generated("hue", fc.integer({ min: 147, max: 153 }));
  const picked: Color = [60, 190, Math.round(60 + (130 * (hue - 120)) / 60)];
  const colors: readonly Color[] = [Bands[0]!, picked, Bands[2]!, Bands[3]!];
  const chart = bitmapFile(
    "mint.bmp",
    240,
    160,
    (x) => colors[Math.floor(x / 60)]!,
  );
  const places = colors.map((_, i) => [(i + 0.5) / 4, 0.5] as const);
  await openFolder(page, [chart]);
  await enter(page, "Color");
  const seen = () => colorsAt(page, chart.name, places);
  const pick = async (band: number) => {
    const box = (await photo(page, chart.name).boundingBox())!;
    const x = box.x + (box.width * (band + 0.5)) / 4;
    await page.mouse.click(x, box.y + box.height / 2);
  };
  await page
    .getByRole("radiogroup", { name: "Color mixer group" })
    .getByRole("radio", { name: "Saturation", exact: true })
    .click();
  const plot = page.getByRole("group", {
    name: "Hue vs Saturation",
    exact: true,
  });
  const points = plot.getByRole("slider");
  const bar = page.getByRole("group", { name: "Points: Hue vs Saturation" });
  const pipette = bar.getByRole("button", { name: "Pick from the photo" });
  await pipette.click();
  await expect(pipette).toHaveAttribute("aria-pressed", "true");
  await expect(bar).toContainText("Press a color in the photo");

  // It has one on each side, and nothing changes yet.
  await pick(1);
  await expect(points).toHaveCount(11);
  await expect(bar).toContainText(/^At 1[3-6]\d°, 0\.00/);
  expect(await seen()).toEqual(colors);
  // Pulled down, it takes the color out of what was picked and no other.
  const point = points.nth(5);
  await expect(point).toHaveAttribute("aria-valuetext", /^At 1[3-6]\d°/);
  for (let i = 0; i < 10; i++) await point.press("Shift+ArrowDown");
  await expect
    .poll(async () => spread((await seen())[1]!))
    .toBeLessThan(spread(picked) / 3);
  expect((await seen()).filter((_, i) => i !== 1)).toEqual(
    colors.filter((_, i) => i !== 1),
  );

  // It is found again by the color that it had, and a gray has no hue.
  await pick(1);
  await expect(bar).toContainText(/^At 1[3-6]\d°, -/);
  await expect(points).toHaveCount(11);
  await pick(3);
  await expect(bar).toContainText("Press a color in the photo");
  await expect(points).toHaveCount(11);
});

/** The color behind a plot, at a place from 0 to 1 across and up. */
const groundAt = (plot: Locator, x: number, y: number) =>
  plot
    .locator("xpath=..")
    .locator("canvas[data-ground]")
    .evaluate(
      (canvas: HTMLCanvasElement, [across, up]) => {
        const { width, height } = canvas;
        const data = canvas
          .getContext("2d")!
          .getImageData(across! * width, (1 - up!) * height, 1, 1).data;
        return [...data].slice(0, 3);
      },
      [x, y],
    );

test("curves show the colors that their points lead to", async ({ page }) => {
  await openFolder(page, [grayRamp]);
  await enter(page, "Color");
  const at = fc.integer({ min: 20, max: 80 }).map((value) => value / 100);
  const x = await generated("across", at);
  const tone = page.getByRole("group", { name: "Tone curve", exact: true });
  const [dark, light] = [
    await groundAt(tone, x, 0.1),
    await groundAt(tone, x, 0.9),
  ];
  expect(Math.max(...dark)).toBeLessThan(40);
  expect(Math.min(...light)).toBeGreaterThan(215);

  await page
    .getByRole("radiogroup", { name: "Curve group", exact: true })
    .getByRole("radio", { name: "Red", exact: true })
    .click();
  const [cyan, red] = [
    await groundAt(tone, x, 0.05),
    await groundAt(tone, x, 0.95),
  ];
  expect(red[0]).toBeGreaterThan(red[1]!);
  expect(cyan[0]).toBeLessThan(cyan[1]!);

  // On the line that does nothing, each hue is itself: green is a third across.
  const hues = page.getByRole("group", { name: "Hue vs Hue", exact: true });
  const [r, g, b] = await groundAt(hues, 1 / 3, 0.5);
  expect(g).toBeGreaterThan(Math.max(r!, b!) + 150);
});
