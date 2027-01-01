import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyTiles, drawPicture } from "../../testings/picture";
import {
  areAlike,
  Cells,
  layersOf,
  LookLength,
  lookOf,
  setsOf,
} from "./likeness";

const [Width, Height] = [120, 80];
type Tiles = (
  across: number,
  down: number,
) => readonly [number, number, number];

const draw = (tiles: Tiles, light = 1, move = 0) =>
  drawPicture(Width, Height, (x, y) => {
    const [r, g, b] = tiles(
      Math.min(1, x / Width + move),
      Math.min(1, y / Height + move),
    );
    return [r * light, g * light, b * light];
  });
const layers = (...args: Parameters<typeof draw>) =>
  layersOf(lookOf(draw(...args)));

describe("photos that are alike", () => {
  it("are the same with less light", async () => {
    const light = fc.double({ min: 0.5, max: 1, noNaN: true });
    await fc.assert(
      fc.property(anyTiles, light, (tiles, less) => {
        expect(areAlike(layers(tiles), layers(tiles, less))).toBe(true);
      }),
      { numRuns: 50 },
    );
  });

  it("are the same from a step to the side", async () => {
    const step = fc.constantFrom(0, 1, 2);
    await fc.assert(
      fc.property(anyTiles, step, (things, cells) => {
        // In front of a wall, so that nothing comes in from the side.
        const isWall = (at: number) => at < 0.25 || at >= 0.75;
        const tiles: Tiles = (x, y) =>
          isWall(x) || isWall(y)
            ? [128, 128, 128]
            : things((x - 0.25) * 2, (y - 0.25) * 2);
        const moved = layers(tiles, 1, cells / Cells);
        expect(areAlike(layers(tiles), moved)).toBe(true);
        expect(areAlike(moved, layers(tiles))).toBe(true);
      }),
      { numRuns: 50 },
    );
  });

  it("are not those whose light and dark are turned around", async () => {
    await fc.assert(
      fc.property(anyTiles, (tiles) => {
        const turned: Tiles = (x, y) => {
          const [r, g, b] = tiles(x, y);
          return [255 - r, 255 - g, 255 - b];
        };
        const first = layers(tiles);
        const { brightness } = first;
        fc.pre(Math.max(...brightness) - Math.min(...brightness) > 60);
        expect(areAlike(first, layers(turned))).toBe(false);
      }),
      { numRuns: 50 },
    );
  });

  it("has a look of one length, whatever the size of the photo", async () => {
    const side = fc.integer({ min: 1, max: 90 });
    await fc.assert(
      fc.property(side, side, anyTiles, (width, height, tiles) => {
        const picture = drawPicture(width, height, (x, y) =>
          tiles(x / width, y / height),
        );
        expect(lookOf(picture)).toHaveLength(LookLength);
      }),
      { numRuns: 50 },
    );
  });
});

describe("setsOf", () => {
  it("has each at most once, in order, and like the first of its set", async () => {
    const alike = (a: number, b: number) => Math.abs(a - b) < 3;
    await fc.assert(
      fc.property(fc.array(fc.nat(40)), (items) => {
        const sets = setsOf(items, alike);
        const all = sets.flat();
        expect(new Set(all).size).toBe(all.length);
        for (const set of sets) {
          expect(set.length).toBeGreaterThan(1);
          expect(set).toEqual([...set].sort((a, b) => a - b));
          for (const place of set) {
            expect(alike(items[set[0]!]!, items[place]!)).toBe(true);
          }
        }
        // Two in a row that are alike are never both alone.
        items.slice(1).forEach((item, i) => {
          if (item === items[i]) {
            expect(all).toContain(i);
            expect(all).toContain(i + 1);
          }
        });
      }),
    );
  });
});
