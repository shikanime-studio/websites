import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gridOf, MostColumns, packCells, unpackCells } from "./cells";
import { CellStep } from "./level";

const place = fc.nat(MostColumns - 1);
const offset = fc.integer({ min: -2000, max: 2000 });
/** What a change is kept as is a little less exact than what was found. */
const change = fc.double({ min: -1, max: 1, noNaN: true });
const cell = fc.record({
  ...{ column: place, row: place, across: offset, down: offset },
  change: fc.tuple(change, change, change),
});
const cells = fc.array(cell, { maxLength: 40 });

describe("packCells", () => {
  it("gives back the squares it was given", async () => {
    await fc.assert(
      fc.property(cells, (list) => {
        const read = unpackCells(packCells(list));
        expect(read).toHaveLength(list.length);
        read.forEach(({ change, ...rest }, i) => {
          const { change: was, ...same } = list[i]!;
          expect(rest).toEqual(same);
          change.forEach((value, channel) => {
            expect(Math.abs(value - was[channel]!)).toBeLessThan(0.0001);
          });
        });
      }),
    );
  });
});

describe("unpackCells", () => {
  it("has nothing for what it can't read, and never fails", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.base64String()), (text) => {
        for (const { column, row } of unpackCells(text)) {
          expect(column).toBeGreaterThanOrEqual(0);
          expect(row).toBeGreaterThanOrEqual(0);
          expect(Math.max(column, row)).toBeLessThan(MostColumns);
        }
      }),
    );
  });

  it("has nothing for a text that was cut off", async () => {
    await fc.assert(
      fc.property(fc.array(cell, { minLength: 1, maxLength: 9 }), (list) => {
        expect(unpackCells(packCells(list).slice(0, -4))).toEqual([]);
      }),
    );
  });
});

describe("gridOf", () => {
  const side = fc.integer({ min: 200, max: 9000 });
  const small = fc.uniqueArray(
    fc.record({
      ...{ column: fc.nat(30), row: fc.nat(30), across: offset, down: offset },
      change: fc.constant([0, 0, 0] as const),
    }),
    { maxLength: 40, selector: ({ column, row }) => `${column},${row}` },
  );
  const fills = fc.record({
    left: fc.double({ min: 0, max: 1, noNaN: true }),
    top: fc.double({ min: 0, max: 1, noNaN: true }),
    step: fc.double({ min: 0.001, max: 0.1, noNaN: true }),
  });

  it("has each square in its place, and its source whole pixels away", async () => {
    await fc.assert(
      fc.property(small, fills, side, side, (list, where, width, height) => {
        const fill = { ...where, cells: packCells(list) };
        const { origin, columns, rows, cells } = gridOf(fill, {
          width,
          height,
        });
        expect(cells).toHaveLength(columns * rows);
        expect(cells.filter((one) => one !== null)).toHaveLength(list.length);
        for (const { column, row, across, down } of list) {
          const x = Math.round((where.left - origin[0]) / where.step) + column;
          const y = Math.round((where.top - origin[1]) / where.step) + row;
          const [right, below] = cells[y * columns + x]!.shift;
          const pixel = (where.step / CellStep) * height;
          expect(right * width).toBeCloseTo(Math.round(across * pixel), 5);
          expect(below * height).toBeCloseTo(Math.round(down * pixel), 5);
        }
      }),
    );
  });
});
