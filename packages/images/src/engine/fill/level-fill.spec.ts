import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scenes } from "../../testings/fill";
import { CellStep, inside, Pixel, Square } from "./level";
import { LevelFill } from "./level-fill";

const levels = scenes.map(({ picture: { width, height, data }, marks }) => ({
  ...{ width, height, marks },
  colors: Float32Array.from(
    { length: width * height * 3 },
    (_, i) => data[Math.floor(i / 3) * 4 + (i % 3)]!,
  ),
}));

describe("levelFill", () => {
  it("copies from where a whole square is known, and nowhere else", async () => {
    await fc.assert(
      fc.property(levels, fc.nat(95), fc.nat(71), (level, x, y) => {
        const isKnown = Square.every(
          ({ across, down }) =>
            inside(level, x + across, y + down) &&
            level.marks[(y + down) * level.width + x + across] === Pixel.known,
        );
        expect(new LevelFill(level).isSource(x, y)).toBe(isKnown);
      }),
    );
  });

  it("has a square for each place whose square touches the hole", async () => {
    await fc.assert(
      fc.property(levels, fc.nat(24), fc.nat(18), (level, column, row) => {
        const touches = Square.some(({ across, down }) => {
          const [x, y] = [column * CellStep + across, row * CellStep + down];
          const at = y * level.width + x;
          return inside(level, x, y) && level.marks[at] === Pixel.hole;
        });
        const fill = new LevelFill(level);
        expect(fill.cellAt(column, row) >= 0).toBe(touches);
      }),
    );
  });

  it("leaves what is known as it was", async () => {
    await fc.assert(
      fc.property(levels, (level) => {
        const fill = new LevelFill(level);
        fill.start();
        const isSame = level.marks.every(
          (mark, at) =>
            mark === Pixel.hole || fill.filled[at * 3] === level.colors[at * 3],
        );
        expect(isSame).toBe(true);
      }),
      { numRuns: 5 },
    );
  });
});
