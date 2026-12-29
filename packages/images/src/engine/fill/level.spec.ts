import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CellStep, halve, Pixel, Square, thickness } from "./level";

const side = fc.integer({ min: 2, max: 24 });
const levels = fc.tuple(side, side).chain(([width, height]) => {
  const pixels = { minLength: width * height, maxLength: width * height };
  return fc.record({
    ...{ width: fc.constant(width), height: fc.constant(height) },
    marks: fc
      .array(fc.constantFrom(...Object.values(Pixel)), pixels)
      .map((list) => Uint8Array.from(list)),
    colors: fc
      .array(fc.nat(255), pixels)
      .map((list) => Float32Array.from(list.flatMap((v) => [v, v, v]))),
  });
});

describe("halve", () => {
  it("loses no pixel of a hole, and stays between its colors", async () => {
    await fc.assert(
      fc.property(levels, (level) => {
        const half = halve(level);
        expect([half.width, half.height]).toEqual([
          Math.floor(level.width / 2),
          Math.floor(level.height / 2),
        ]);
        half.marks.forEach((mark, at) => {
          const x = (at % half.width) * 2;
          const y = Math.floor(at / half.width) * 2;
          const four = [0, 1, level.width, level.width + 1].map(
            (by) => y * level.width + x + by,
          );
          expect(mark).toBe(Math.max(...four.map((i) => level.marks[i]!)));
          const reds = four.map((i) => level.colors[i * 3]!);
          expect(half.colors[at * 3]).toBeGreaterThanOrEqual(Math.min(...reds));
          expect(half.colors[at * 3]).toBeLessThanOrEqual(Math.max(...reds));
        });
      }),
    );
  });
});

describe("thickness", () => {
  it("is about the narrow side of a hole that is a rectangle", async () => {
    const part = fc.integer({ min: 1, max: 20 });
    await fc.assert(
      fc.property(part, part, (wide, high) => {
        const [width, height] = [wide + 4, high + 4];
        const marks = Uint8Array.from({ length: width * height }, (_, at) => {
          const [x, y] = [at % width, Math.floor(at / width)];
          const isIn = x >= 2 && x < wide + 2 && y >= 2 && y < high + 2;
          return isIn ? Pixel.hole : Pixel.known;
        });
        const colors = new Float32Array(marks.length * 3);
        const found = thickness({ width, height, marks, colors });
        expect(Math.abs(found - Math.min(wide, high))).toBeLessThanOrEqual(1);
      }),
    );
  });
});

describe("the squares", () => {
  it("add up to one at every pixel", async () => {
    const at = fc.nat(CellStep - 1);
    await fc.assert(
      fc.property(at, at, (x, y) => {
        const sum = Square.filter(
          ({ across, down }) =>
            (across - x) % CellStep === 0 && (down - y) % CellStep === 0,
        ).reduce((sum, { share }) => sum + share, 0);
        expect(sum).toBeCloseTo(1, 10);
      }),
    );
  });
});
