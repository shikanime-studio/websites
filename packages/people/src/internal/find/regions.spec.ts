import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { besides, None, regionsOf, spread } from "./regions";

/** Any places of a small grid. */
const grid = fc
  .record({
    width: fc.integer({ min: 1, max: 9 }),
    height: fc.integer({ min: 1, max: 9 }),
  })
  .chain(({ width, height }) =>
    fc.record({
      width: fc.constant(width),
      cells: fc.array(fc.boolean(), {
        minLength: width * height,
        maxLength: width * height,
      }),
    }),
  );

describe("regionsOf", () => {
  it("puts places together exactly when a way leads from one to the other", async () => {
    await fc.assert(
      fc.property(grid, ({ width, cells }) => {
        const { labels } = regionsOf((at) => cells[at]!, width, cells.length);
        cells.forEach((isIn, at) => {
          expect(labels[at] !== None).toBe(isIn);
          besides(at, width, cells.length, (next) => {
            if (isIn && cells[next]) expect(labels[next]).toBe(labels[at]);
          });
        });
        // No label is shared by places without a way between them.
        const reached = new Int32Array(cells.length).fill(None);
        for (const label of new Set(labels.filter((one) => one !== None))) {
          reached[labels.indexOf(label)] = label;
        }
        spread(reached, (at) => cells[at]!, width);
        expect(reached).toEqual(labels);
      }),
    );
  });

  it("measures each of them", async () => {
    await fc.assert(
      fc.property(grid, ({ width, cells }) => {
        const { labels, regions } = regionsOf(
          (at) => cells[at]!,
          width,
          cells.length,
        );
        const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
        regions.forEach((region, index) => {
          const places = cells.flatMap((_, at) =>
            labels[at] === index ? [at] : [],
          );
          const across = places.map((at) => at % width);
          const down = places.map((at) => Math.floor(at / width));
          const { size, left, right, top, bottom, middle } = region;
          expect({ size, left, right, top, bottom }).toEqual({
            size: places.length,
            ...{ left: Math.min(...across), right: Math.max(...across) },
            ...{ top: Math.min(...down), bottom: Math.max(...down) },
          });
          expect(middle[0]).toBeCloseTo(sum(across) / size, 9);
          expect(middle[1]).toBeCloseTo(sum(down) / size, 9);
        });
      }),
    );
  });
});

describe("spread", () => {
  it("leaves labels as they are, and reaches all that it can", async () => {
    await fc.assert(
      fc.property(grid, fc.array(fc.nat(80)), ({ width, cells }, starts) => {
        const labels = new Int32Array(cells.length).fill(None);
        starts.forEach((at, label) => {
          if (at < labels.length) labels[at] = label;
        });
        const before = labels.slice();
        spread(labels, (at) => cells[at]!, width);
        labels.forEach((label, at) => {
          if (before[at] !== None) expect(label).toBe(before[at]);
          else if (!cells[at]) expect(label).toBe(None);
          besides(at, width, labels.length, (next) => {
            const isStuck = before[next] === None && !cells[next];
            if (label !== None && !isStuck) {
              expect(labels[next]).not.toBe(None);
            }
          });
        });
      }),
    );
  });
});
