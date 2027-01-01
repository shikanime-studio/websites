import type { ArwFixture } from "@shikanime-studio/images/testings/arw";
import type { FolderFile } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { trouble } from "@shikanime-studio/config/attention";
import { buildArw } from "@shikanime-studio/images/testings/arw";
import { buildRaf, XTrans } from "@shikanime-studio/images/testings/raf";
import { compressPixels } from "@shikanime-studio/images/testings/raf-compressed";
import { ArwTag } from "../../../../packages/images/src/codec/arw/arw";
import {
  colorsAt,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  openPhoto,
  photo,
  select,
  toAllPhotos,
} from "../testings/folder";

/** Photos from the sensors of Sony and Fujifilm, however cameras store them. */

const Black = 512;
const [width, height] = [128, 96];
const crop = { x: 12, y: 12, width: 96, height: 72 };
const camera = fixture("_DSC0455.JPG");

const colorsOf = (cell: (x: number, y: number) => number, unit: number) =>
  Uint16Array.from({ length: width * height }, (_, i) => {
    const color = cell(i % width, Math.floor(i / width));
    return Math.round([4500, 3000, 1200][color]! * unit);
  });
const bayer = (x: number, y: number) => (x % 2) + (y % 2);
const xTrans = (x: number, y: number) => XTrans[(y % 6) * 6 + (x % 6)]!;

/** A Sony that saw one orange. */
const arw = (options: Partial<ArwFixture>) =>
  buildArw({
    ...{ width, height, crop, storage: "uncompressed", jpegs: [camera.bytes] },
    ...{ data: colorsOf(bayer, 1).map((value) => value + Black) },
    whiteBalance: [1024, 1024, 1024, 1024],
    ...options,
  });

/** A Fujifilm that saw the same, and compressed it. */
const raf = (bases?: () => number) => {
  const data = colorsOf(xTrans, 1).map((value) => value + Black);
  const pixels = { width, height, bits: 14, data, pattern: XTrans };
  return buildRaf({
    ...{ width, height, crop, data, pattern: XTrans, black: Black },
    compressed: compressPixels({
      ...{ ...pixels, isXTrans: true, ...(bases && { bases }) },
    }),
    whiteBalance: [300, 300, 300],
  });
};

/** Half of the light arrives in the corners, and the file says so. */
const shaded = () => {
  const numbers = [0, 4000, 9000, 12_984];
  const knots = numbers.map((number, i) => ({
    at: (i + 0.5) / 3,
    light: 2 ** (0.5 - 2 ** (number / 8192 - 1)),
  }));
  const lightAt = (distance: number) => {
    const next = knots.findIndex(({ at }) => at >= distance);
    if (next <= 0) return knots[0]!.light;
    const [from, to] = [knots[next - 1]!, knots[next]!];
    const part = (distance - from.at) / (to.at - from.at);
    return from.light + (to.light - from.light) * part;
  };
  const data = colorsOf(bayer, 1).map((value, i) => {
    const x = (i % width) - crop.x - 47.5;
    const y = Math.floor(i / width) - crop.y - 35.5;
    return Black + value * lightAt(Math.hypot(x, y) / Math.hypot(48, 36));
  });
  const zeros = (count: number) =>
    Array.from<number>({ length: count }).fill(0);
  return arw({
    data,
    lens: [
      [ArwTag.distortion, [4, ...zeros(4)]],
      [ArwTag.fringe, [8, ...zeros(8)]],
      [ArwTag.light, [4, ...numbers]],
    ],
  });
};

const oranges: FolderFile[] = [
  { name: "1-plain.ARW", bytes: arw({}) },
  // Half of what comes out, as the camera's curve has it.
  {
    name: "2-packed.ARW",
    bytes: arw({
      storage: "compressed",
      data: colorsOf(bayer, 0.5).map((value) => (value + Black) / 2),
    }),
  },
  { name: "3-lossless.ARW", bytes: arw({ storage: "lossless", tileSize: 32 }) },
  { name: "4-hidden.ARW", bytes: arw({ model: "NEX-7", hiddenKey: 12_345 }) },
  { name: "5-lossless.RAF", bytes: raf() },
  { name: "6-lossy.RAF", bytes: raf(() => 2) },
  { name: "7-lens.ARW", bytes: shaded() },
];
const cut = "8-cut.ARW";
const odd = "9-odd-lens.ARW";
const files: FolderFile[] = [
  ...oranges,
  { name: cut, bytes: arw({}).slice(0, -500) },
  {
    name: odd,
    bytes: arw({ lens: [[ArwTag.light, [2, 32_767, 32_767]]] }),
  },
];

const corners = [
  ...[[0.5, 0.5] as const, [0.02, 0.02] as const, [0.98, 0.02] as const],
  ...[[0.02, 0.98] as const, [0.98, 0.98] as const],
];

test.beforeEach(async ({ page }) => {
  await openFolder(page, files);
});

test("a RAW photo of a Sony or a Fujifilm shows what its sensor saw", async ({
  page,
}) => {
  for (const { name } of oranges) {
    await select(page, name);
    await enterLibrary(page, "Info");
    await expect(page.getByText("96 × 72")).toBeVisible();
    await enter(page, "Color");
    await expect(photo(page, name)).toBeVisible();
    const colors = await colorsAt(page, name, corners);
    const [middle] = colors;
    expect(middle![0]).toBeGreaterThan(middle![1] + 20);
    expect(middle![1]).toBeGreaterThan(middle![2] + 20);
    // Also in the corners that got less light.
    for (const color of colors) {
      color.forEach((value, i) => {
        expect(Math.abs(value - middle![i]!)).toBeLessThan(6);
      });
    }
    await expect(trouble(page, name)).toHaveCount(0);
  }
});

test("a damaged RAW photo is shown as far as it can be, and Fade says so", async ({
  page,
}) => {
  await toAllPhotos(page);
  await openPhoto(page, cut);
  await expect(photo(page, cut)).toBeVisible();
  await expect(
    trouble(page, `The sensor data of ${cut} is damaged.`),
  ).toBeAttached();
  // The JPEG that the camera made is much larger than this sensor.
  await enterLibrary(page, "Info");
  await expect(page.getByText("96 × 72")).toHaveCount(0);

  await enter(page, "Color");
  await select(page, odd);
  await expect(photo(page, odd)).toBeVisible();
  await expect(
    trouble(page, `The lens correction in ${odd} is damaged.`),
  ).toBeAttached();
  await expect(trouble(page, cut)).toHaveCount(0);
});
