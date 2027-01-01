import type { Locator, Page } from "@playwright/test";
import type {
  Graph,
  ModuleSettings,
  RenderPlugin,
} from "@shikanime-studio/images";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { plugins } from "../../src/lib/plugins/plugins";
import { bitmapFile } from "../testings/chart";
import { enter, openFolder, photo, press } from "../testings/folder";

/** What is on screen is what is exported, however large it shows. */

const jpeg = readFileSync(new URL("./fixtures/_DSC0385.JPG", import.meta.url));

/** Out of 255. Rounding alone makes up to half of one. */
const Alike = 1;

const graphOf = (modules: ModuleSettings): Graph => [
  { modules, mask: { kind: "all" }, opacity: 1 },
];

/** Most of the way to the ends of its sliders, but for what covers it all. */
const strong = ({ id, params }: RenderPlugin): Graph =>
  graphOf({
    [id]: Object.fromEntries(
      Object.entries(params).map(([name, { default: usual, max }]) => [
        name,
        usual + (max - usual) * 0.4,
      ]),
    ),
  });

const fromFile = (
  page: Page,
  { bytes, type }: { bytes: Uint8Array; type: string },
  graphs: readonly Graph[],
  times: number,
) =>
  page.evaluate(
    async ({ encoded, type, graphs, times }) => {
      const path = "/tests/testings/harness.ts";
      const { fromFile }: typeof import("../testings/harness") = await import(
        /* @vite-ignore */ path
      );
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      return fromFile(new File([bytes], "photo", { type }), graphs, times);
    },
    { encoded: Buffer.from(bytes).toString("base64"), type, graphs, times },
  );

test("every module looks the same on a small screen as in the file", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const drawing = plugins.filter(({ kind }) => kind === "pass");
  const photo = { bytes: jpeg, type: "image/jpeg" };
  const apart = await fromFile(page, photo, drawing.map(strong), 4);
  test.skip(apart === null, "This browser has no WebGPU");
  const byName = drawing.map(({ id }, at) => [id, apart![at]!] as const);
  expect(byName.filter(([, far]) => far > Alike)).toEqual([]);
});

/** What edits cover: a part of the photo, some of its colors, or both. */
const shape = { softness: 0.3, inverted: false };
const warm = {
  ...{ hue: 0.08, hueWidth: 0.3, saturationLow: 0.1, saturationHigh: 1 },
  ...{ brightnessLow: 0.2, brightnessHigh: 1, softness: 0.1, inverted: false },
};
const stroke = {
  ...{ erase: false, size: 0.15, softness: 0.3 },
  points: [0.3, 0.3, 0.6, 0.6],
};
const sorted = { pixelSort: { length: 0.3 } };
const brighter = { light: { exposure: 0.5 } };
const parts: Record<string, Graph[number]> = {
  gradient: {
    mask: { kind: "linear", angle: 20, position: 0.5, ...shape },
    ...{ modules: sorted, opacity: 1 },
  },
  circle: {
    mask: { kind: "radial", x: 0.5, y: 0.4, size: 0.3, ...shape },
    ...{ modules: brighter, opacity: 0.8 },
  },
  brush: {
    mask: { kind: "brush", strokes: [stroke], inverted: false },
    ...{ modules: sorted, opacity: 1 },
  },
  range: {
    ...{ mask: { kind: "all" }, range: warm },
    ...{ modules: { ...brighter, ...sorted }, opacity: 1 },
  },
};

test("edits of a part look the same too, alone and together", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const all = Object.values(parts);
  const photo = { bytes: jpeg, type: "image/jpeg" };
  // Something in each goes by pixels: color alone is drawn as small as it shows.
  const graphs = [...all.map((one) => [...graphOf(sorted), one]), all];
  const apart = await fromFile(page, photo, graphs, 4);
  test.skip(apart === null, "This browser has no WebGPU");
  const names = [...Object.keys(parts), "together"];
  const byName = names.map((name, at) => [name, apart![at]!] as const);
  expect(byName.filter(([, far]) => far > Alike)).toEqual([]);
});

test("a photo that is drawn in bands has no seams", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // More than one band, and no two pixels in a row are alike.
  const { bytes } = bitmapFile("large.bmp", 2400, 1920, (x, y) => {
    const value = (x * 37 + y * 101 + x * y) % 200;
    return [value, (value * 3) % 200, 200 - value];
  });
  const large = { bytes, type: "image/bmp" };
  const graphs = [0, 1].map((vertical) =>
    graphOf({ pixelSort: { length: 0.1, vertical } }),
  );
  const apart = await fromFile(page, large, graphs, 8);
  test.skip(apart === null, "This browser has no WebGPU");
  for (const far of apart!) expect(far).toBeLessThan(Alike);
});

const beyondItsPlace = (canvas: Locator) =>
  canvas.evaluate((element) => {
    const drawn = element as HTMLCanvasElement;
    const { width, height } = drawn.getBoundingClientRect();
    return Math.max(
      Math.abs(drawn.width - width * devicePixelRatio),
      Math.abs(drawn.height - height * devicePixelRatio),
    );
  });

test("the photo is drawn as large as its place", async ({ page }) => {
  await openFolder(page, [{ name: "a.jpg", bytes: jpeg }]);
  await enter(page, "Effects");
  await press(page, "Length", "End");
  for (const width of [1400, 900]) {
    await page.setViewportSize({ width, height: 700 });
    await expect
      .poll(() => beyondItsPlace(photo(page, "a.jpg")))
      .toBeLessThan(2);
  }
});
