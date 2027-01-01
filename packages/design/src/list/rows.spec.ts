import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { rowsIn, spacesOf, stacked, tracksOf, withRows } from "./rows";

const size = fc.integer({ min: 1, max: 500 });
const gap = fc.integer({ min: 0, max: 40 });

/** Rows of any size, one below the other, and some of them that are drawn. */
const lists = fc
  .tuple(fc.array(size, { minLength: 1, maxLength: 40 }), gap)
  .chain(([sizes, gap]) => {
    const { rows } = stacked(sizes, gap);
    return fc.record({
      rows: fc.constant(rows),
      gap: fc.constant(gap),
      drawn: fc.subarray(rows, { minLength: 1 }),
    });
  });

describe("the room for rows that aren't drawn", () => {
  it("leaves each drawn row where it would stand in the whole list", () => {
    fc.assert(
      fc.property(lists, ({ rows, gap, drawn }) => {
        const total = rows.at(-1)?.end ?? 0;
        const { before, after, between } = spacesOf(drawn, { total, gap });
        let at = before;
        for (const { index, start, end } of drawn) {
          expect(at).toBe(start);
          const space = between.get(index);
          at = end + gap + (space === undefined ? 0 : space + gap);
        }
        expect((drawn.at(-1)?.end ?? 0) + after).toBe(total);
      }),
    );
  });

  it("is never less than nothing", () => {
    fc.assert(
      fc.property(lists, ({ rows, gap, drawn }) => {
        const total = rows.at(-1)?.end ?? 0;
        const { before, after, between } = spacesOf(drawn, { total, gap });
        for (const space of [before, after, ...between.values()]) {
          expect(space).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });

  it("is all of the list while nothing is drawn", () => {
    expect(spacesOf([], { total: 9, gap: 1 })).toMatchObject({ after: 9 });
  });
});

describe("rows", () => {
  it("stand one below the other, as far apart as the gap", () => {
    fc.assert(
      fc.property(fc.array(size), gap, (sizes, gap) => {
        const { rows, total } = stacked(sizes, gap);
        expect(rows.map(({ start, end }) => end - start)).toEqual(sizes);
        for (const [at, { end }] of rows.entries()) {
          expect(rows[at + 1]?.start ?? total + gap).toBe(end + gap);
        }
      }),
    );
  });

  it("hold everything, and none of them is empty", () => {
    fc.assert(
      fc.property(fc.nat(5000), fc.integer({ min: 1, max: 9 }), (count, of) => {
        const rows = rowsIn(count, of);
        expect(rows * of).toBeGreaterThanOrEqual(count);
        expect(Math.max(0, rows - 1) * of).toBeLessThanOrEqual(count);
      }),
    );
  });

  it("are drawn once each, in order, and only if they are there", () => {
    const some = fc.array(fc.nat(50));
    fc.assert(
      fc.property(some, some, fc.integer({ min: 51, max: 60 }), (a, b, of) => {
        const rows = withRows(a, [-1, ...b, of], of);
        expect(rows).toEqual(
          [...new Set([...a, ...b])].toSorted((x, y) => x - y),
        );
      }),
    );
  });

  it("are read from what the browser says of a grid", () => {
    fc.assert(
      fc.property(fc.array(size), (sizes) => {
        const said = sizes.map((size) => `${size}px`).join(" ") || "none";
        expect(tracksOf(said)).toEqual(sizes);
      }),
    );
  });
});
