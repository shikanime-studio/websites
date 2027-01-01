import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { marks, markSize } from "@shikanime-studio/design/marks";
import * as fc from "fast-check";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { homeIcon, icoOf, markShare, tabIcon, withIcons } from "./icons";

const read = (product: string, name: string) =>
  readFileSync(
    fileURLToPath(
      new URL(`../../../apps/${product}/public/${name}`, import.meta.url),
    ),
  );

/** The corners of a mark: all of its lines are straight. */
const cornersOf = (path: string) =>
  Array.from(path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g), ([, x, y]) => ({
    x: Number(x),
    y: Number(y),
  }));

const pixels = async (picture: Uint8Array, side: number) =>
  sharp(picture, { density: 600 })
    .resize(side, side)
    .removeAlpha()
    .raw()
    .toBuffer();

describe("the marks", () => {
  it("are all different", () => {
    const paths = Object.values(marks);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each(Object.entries(marks))("%s survives any cut", (_, path) => {
    const middle = markSize / 2;
    for (const { x, y } of cornersOf(path)) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x, y)).toBeLessThanOrEqual(markSize);
      // Android keeps what is in the circle of 80% of the width.
      const reach = Math.hypot(x - middle, y - middle) * markShare;
      expect(reach).toBeLessThan(markSize * 0.4);
    }
  });
});

describe.each(withIcons)("the icons of %s", (product) => {
  it("has its mark in the tab", () => {
    expect(read(product, "icon.svg").toString()).toBe(tabIcon(product));
  });

  it.each([
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["icon-maskable-512.png", 512],
    ["apple-touch-icon.png", 180],
  ])("has its mark in %s", async (name, side) => {
    const drawn = await pixels(Buffer.from(homeIcon(product)), side);
    const kept = await pixels(read(product, name), side);
    const apart = drawn.reduce(
      (sum, value, index) => sum + Math.abs(value - (kept[index] ?? 0)),
      0,
    );
    // Not to the bit: another version of the renderer may round differently.
    expect(apart / drawn.length).toBeLessThan(1);
  });
});

it.each([
  ["icon.svg", tabIcon("companion")],
  ["mac.svg", `d="${marks.companion}"`],
])("the companion has its mark in %s", (name, mark) => {
  const icons = "../../companion/desktop/icons/";
  const drawing = new URL(`${icons}${name}`, import.meta.url);
  expect(readFileSync(fileURLToPath(drawing), "utf8")).toContain(mark);
});

it("puts any pictures in an .ico, each where its entry says", async () => {
  const picture = fc.record({
    side: fc.integer({ min: 1, max: 256 }),
    png: fc.uint8Array({ maxLength: 64 }),
  });
  await fc.assert(
    fc.property(fc.array(picture, { maxLength: 6 }), (pictures) => {
      const bytes = icoOf(pictures);
      const view = new DataView(bytes.buffer);
      expect(view.getUint16(2, true)).toBe(1);
      expect(view.getUint16(4, true)).toBe(pictures.length);
      const found = pictures.map((_, index) => {
        const entry = 6 + 16 * index;
        const offset = view.getUint32(entry + 12, true);
        const length = view.getUint32(entry + 8, true);
        return {
          side: view.getUint8(entry) || 256,
          png: bytes.slice(offset, offset + length),
        };
      });
      expect(found).toEqual(pictures);
    }),
  );
});

it.each(withIcons)("%s has a favicon.ico of three sizes", async (product) => {
  const bytes = read(product, "favicon.ico");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sides = await Promise.all(
    Array.from({ length: view.getUint16(4, true) }, async (_, index) => {
      const entry = 6 + 16 * index;
      const length = view.getUint32(entry + 8, true);
      const offset = view.getUint32(entry + 12, true);
      const picture = sharp(bytes.subarray(offset, offset + length));
      const { width, height } = await picture.metadata();
      return [width, height];
    }),
  );
  expect(sides).toEqual([
    [16, 16],
    [32, 32],
    [48, 48],
  ]);
});
