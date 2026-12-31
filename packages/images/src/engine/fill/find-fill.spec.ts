import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cover, sceneOf, scenes } from "../../testings/fill";
import { findFill } from "./find-fill";
import { CellStep, Pixel, Square } from "./level";

/** Each of these is a second of work on a slow computer. */
const runs = { numRuns: 10 };
const patient = { timeout: 60_000 };

/** Only four rows of a floor that is not much darker than the wall. */
const sliver = sceneOf({
  ...{ wall: 122, floor: 65, fall: -11, line: 48 },
  ...{ x: 44, wide: 6, top: 7, high: 45 },
});

/** The line of the floor comes out half a square too high behind them. */
const highLine = { wall: 180, darker: 38, line: 121, left: 40, wide: 23 };

describe("findFill", patient, () => {
  it("shows the wall and the floor behind an object, in the light that falls on them", async () => {
    await fc.assert(
      fc.property(scenes, (scene) => {
        const greens = cover(scene, findFill(scene.picture, scene.marks));
        const off = Array.from(scene.marks.keys())
          .filter((at) => scene.marks[at] === Pixel.hole)
          .map((at) => Math.abs(greens[at]! - scene.truth[at]!));
        const mean = off.reduce((sum, value) => sum + value, 0) / off.length;
        expect(mean).toBeLessThan(2 + scene.confusion);
      }),
      { ...runs, examples: [[sliver]] },
    );
  });

  it("copies only from what is known, for every pixel of the hole", async () => {
    await fc.assert(
      fc.property(scenes, fc.nat(71), ({ picture, marks }, barred) => {
        const { width, height } = picture;
        const some = marks.slice();
        // Something that was healed before, all across the photo.
        for (let at = barred * width; at < (barred + 1) * width; at++) {
          if (some[at] === Pixel.known) some[at] = Pixel.barred;
        }
        const covered = new Float32Array(marks.length);
        for (const cell of findFill(picture, some)) {
          for (const by of Square) {
            const x = cell.column * CellStep + by.across;
            const y = cell.row * CellStep + by.down;
            const [fromX, fromY] = [x + cell.across, y + cell.down];
            expect(fromX >= 0 && fromX < width).toBe(true);
            expect(fromY >= 0 && fromY < height).toBe(true);
            expect(some[fromY * width + fromX]).toBe(Pixel.known);
            if (x < 0 || y < 0 || x >= width || y >= height) continue;
            covered[y * width + x]! += by.share;
          }
        }
        some.forEach((mark, at) => {
          if (mark === Pixel.hole) expect(covered[at]).toBeCloseTo(1, 5);
        });
      }),
      runs,
    );
  });

  it("finds the same every time", async () => {
    await fc.assert(
      fc.property(scenes, ({ picture, marks }) => {
        expect(findFill(picture, marks)).toEqual(findFill(picture, marks));
      }),
      { numRuns: 5 },
    );
  });

  it("has nothing when nothing is known", async () => {
    await fc.assert(
      fc.property(scenes, ({ picture, marks }) => {
        expect(findFill(picture, marks.fill(Pixel.hole))).toEqual([]);
      }),
      { numRuns: 3 },
    );
  });
});

describe("findFill next to someone", patient, () => {
  it("never puts a part of them where only the backdrop was", async () => {
    const [width, height] = [120, 160];
    const placed = fc.record({
      dark: fc.integer({ min: 4, max: 40 }),
      bright: fc.integer({ min: 150, max: 250 }),
      left: fc.integer({ min: 24, max: 40 }),
      reach: fc.integer({ min: 16, max: 34 }),
      top: fc.integer({ min: 0, max: 30 }),
      high: fc.integer({ min: 40, max: 100 }),
    });
    await fc.assert(
      fc.property(placed, ({ dark, bright, left, reach, top, high }) => {
        const marks = new Uint8Array(width * height);
        const data = new Uint8ClampedArray(width * height * 4).fill(255);
        const right = left + 36;
        marks.forEach((_, at) => {
          const [x, y] = [at % width, Math.floor(at / width)];
          // Folds of a costume, in front of a backdrop with grain.
          const isPerson = x >= left && x < right && y >= 20;
          const color = isPerson
            ? bright - ((x + y) % 9) * 12
            : dark + ((x * 7919 + y * 104729) % 5);
          if (x >= width - reach && y >= top && y < top + high) {
            marks[at] = Pixel.hole;
          }
          data.fill(color, at * 4, at * 4 + 3);
        });
        const picture = { width, height, data };
        const greens = cover({ picture, marks }, findFill(picture, marks));
        marks.forEach((mark, at) => {
          if (mark === Pixel.hole) {
            expect(Math.abs(greens[at]! - dark)).toBeLessThan(16);
          }
        });
      }),
      runs,
    );
  });
});

describe("findFill behind someone who stands on a floor", patient, () => {
  it("goes on with the floor down to their feet, and with the wall above", async () => {
    const [width, height] = [120, 160];
    const placed = fc.record({
      wall: fc.integer({ min: 180, max: 220 }),
      darker: fc.integer({ min: 24, max: 40 }),
      line: fc.integer({ min: 118, max: 126 }),
      left: fc.integer({ min: 40, max: 60 }),
      wide: fc.integer({ min: 16, max: 24 }),
    });
    await fc.assert(
      fc.property(placed, ({ wall, darker, line, left, wide }) => {
        const marks = new Uint8Array(width * height);
        const data = new Uint8ClampedArray(width * height * 4).fill(255);
        const behind = (at: number) =>
          Math.floor(at / width) < line ? wall : wall - darker;
        marks.forEach((_, at) => {
          const [x, y] = [at % width, Math.floor(at / width)];
          const isPerson = x >= left && x < left + wide && y >= 16 && y < 144;
          if (isPerson) marks[at] = Pixel.hole;
          data.fill(isPerson ? 8 : behind(at), at * 4, at * 4 + 3);
        });
        const picture = { width, height, data };
        const greens = cover({ picture, marks }, findFill(picture, marks));
        marks.forEach((mark, at) => {
          const away = Math.abs(Math.floor(at / width) - line);
          // The squares lie over each other, so the line is as wide as one.
          if (mark === Pixel.hole && away > 2 * CellStep) {
            expect(Math.abs(greens[at]! - behind(at))).toBeLessThan(8);
          }
        });
      }),
      { ...runs, examples: [[highLine]] },
    );
  });
});
