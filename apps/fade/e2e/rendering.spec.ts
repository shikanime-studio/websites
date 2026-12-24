import type { Page } from "@playwright/test";
import type { Overlay } from "@shikanime-studio/images";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  buildRaf,
  XTrans,
} from "../../../packages/images/src/codec/raf-fixture";
import {
  frameCrop,
} from "../../../packages/images/src/engine/plugins/crop";

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

const jpeg = readFileSync(
  new URL("./fixtures/_DSC0455.JPG", import.meta.url),
);

/** A sensor that saw one orange, as an unlisted camera would record it. */
function flatRaf() {
  const [width, height] = [120, 96];
  const orange = [6000, 4000, 1500];
  const data = Uint16Array.from({ length: width * height }, (_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    return 1000 + orange[XTrans[(y % 6) * 6 + (x % 6)]!]!;
  });
  return buildRaf({
    width,
    height,
    crop: { x: 6, y: 6, width: 108, height: 72 },
    data,
    pattern: XTrans,
    black: 1000,
    whiteBalance: [300, 300, 300],
  });
}

const overlay = (
  modules: Overlay["modules"],
  mask: Overlay["mask"] = { kind: "all" },
): Overlay => ({ modules, mask, opacity: 1 });

const draw = (
  page: Page,
  bytes: Uint8Array,
  type: string,
  stacks: Overlay[][],
) =>
  page.evaluate(
    async ({ encoded, type, stacks }) => {
      const path = "/e2e/harness.ts";
      const { draw }: typeof import("./harness") = await import(
        /* @vite-ignore */ path
      );
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      return draw(new File([bytes], "photo"), type, stacks);
    },
    { encoded: base64(bytes), type, stacks },
  );

interface Frame {
  width: number;
  height: number;
  data: number[];
}
const pixel = ({ width, data }: Frame, x: number, y: number) =>
  data.slice((y * width + x) * 4, (y * width + x) * 4 + 3);
const mean = ({ data }: Frame) =>
  data.reduce((sum, value) => sum + value, 0) / data.length;

/** A small picture without loss, where no two pixels in a row are alike. */
function bitmapFile(width: number, height: number) {
  const row = Math.ceil((width * 3) / 4) * 4;
  const bytes = Buffer.alloc(54 + row * height);
  bytes.write("BM");
  bytes.writeUInt32LE(bytes.length, 2);
  bytes.writeUInt32LE(54, 10);
  bytes.writeUInt32LE(40, 14);
  bytes.writeInt32LE(width, 18);
  bytes.writeInt32LE(height, 22);
  bytes.writeUInt16LE(1, 26);
  bytes.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width * 3; x++) {
      bytes[54 + y * row + x] = (x * 37 + y * 101 + x * y) % 200;
    }
  }
  return bytes;
}

/**
 * Draws with the real worker and a real GPU device, which unit tests replace.
 * Skipped where the browser has none.
 */
test("photos of every format go through the same modules", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const top = {
    kind: "linear",
    angle: 0,
    position: 0.5,
    softness: 0.1,
    inverted: false,
  } as const;
  const sorted = { pixelSort: { length: 1, low: 0, high: 1, vertical: 1 } };
  const photo = await draw(page, jpeg, "image/jpeg", [
    [],
    [overlay({ light: { exposure: 1 } }, top)],
    [overlay(sorted)],
    [overlay({ color: { saturation: -1 } }), overlay(sorted, top)],
  ]);
  test.skip(photo === null, "This browser has no WebGPU device");
  const frame = (drawn: typeof photo, index: number): Frame =>
    drawn!.frames[index]!;
  const [plain, lit] = [frame(photo, 0), frame(photo, 1)];
  const [columns, mixed] = [frame(photo, 2), frame(photo, 3)];

  // Exposure reaches the masked half and nothing below it.
  expect(pixel(lit, 40, 10)[1]).toBeGreaterThan(pixel(plain, 40, 10)[1]! + 10);
  expect(pixel(lit, 40, 110)).toEqual(pixel(plain, 40, 110));

  // Sorting moves pixels without changing them, darkest first.
  expect(mean(columns)).toBeCloseTo(mean(plain), 1);
  const green = [5, 60, 115].map((y) => pixel(columns, 40, y)[1]!);
  expect(green).toEqual([...green].sort((a, b) => a - b));

  // An effect works on what the overlays below it made.
  const [r, g, b] = pixel(mixed, 40, 10);
  expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(3);

  const raw = await draw(page, flatRaf(), "image/x-fujifilm-raf", [
    [],
    [overlay({ light: { exposure: -1 } })],
  ]);
  expect(raw!.size).toEqual([108, 72]);
  const [flat, darker] = [frame(raw, 0), frame(raw, 1)];
  const orange = pixel(flat, 50, 30);
  expect(orange[0]).toBeGreaterThan(orange[1]! + 20);
  expect(orange[1]).toBeGreaterThan(orange[2]! + 20);
  for (const [x, y] of [[0, 0], [107, 71], [33, 58]] as const) {
    pixel(flat, x, y).forEach((value, channel) => {
      expect(Math.abs(value - orange[channel]!)).toBeLessThan(3);
    });
  }
  expect(mean(darker)).toBeLessThan(mean(flat));
});

test("a crop shows the same pixels, with masks where they were", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const size = { width: 80, height: 60 };
  const mask: Overlay["mask"] = {
    kind: "radial",
    ...{ x: 0.3, y: 0.4, size: 0.5, softness: 0.5, inverted: false },
  };
  const lit = overlay({ light: { exposure: 1 } }, mask);
  const cuts = [
    { left: 0, top: 0, right: 0, bottom: 0 },
    { left: 0.25, top: 0.05, right: 0.2, bottom: 0.25 },
  ];
  const crops = cuts.flatMap((cut) =>
    [0, 1].flatMap((mirrored) =>
      [0, 1, 2, 3].map((turns) => ({ ...cut, angle: 0, turns, mirrored })),
    ),
  );
  const drawn = await draw(page, bitmapFile(80, 60), "image/bmp", [
    [lit],
    ...crops.map((crop) => [overlay({ crop }), lit]),
  ]);
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [whole, ...frames] = drawn!.frames as [Frame, ...Frame[]];
  frames.forEach((frame, index) => {
    const framing = frameCrop(size, crops[index]!);
    expect(framing.size).toEqual({ width: frame.width, height: frame.height });
    let worst = 0;
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        const from = [(x + 0.5) / frame.width, (y + 0.5) / frame.height];
        const [column, row] = [framing.x, framing.y].map(([a, b], i) =>
          Math.floor(
            (a * (from[0]! - 0.5) + b * (from[1]! - 0.5) + framing.center[i]!) *
              [size.width, size.height][i]!,
          ),
        );
        const before = pixel(whole, column!, row!);
        pixel(frame, x, y).forEach((value, channel) => {
          worst = Math.max(worst, Math.abs(value - before[channel]!));
        });
      }
    }
    expect(worst).toBeLessThanOrEqual(1);
  });
});
