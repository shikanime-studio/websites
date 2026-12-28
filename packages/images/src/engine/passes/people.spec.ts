import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { createEdgeReader, peopleFragment, weightOf } from "./people";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const color = fc.tuple(fraction, fraction, fraction);
const side = fc.integer({ min: 1, max: 40 });
const place = fc.tuple(fraction, fraction);

/** Reads a map and a photo that are given as functions of a place. */
const readerOf = (
  map: (x: number, y: number) => number,
  photo: (x: number, y: number) => readonly [number, number, number],
) => {
  const read = (uv: d.v2f) => d.vec4f(...photo(uv.x, uv.y), 1);
  return createEdgeReader((cell) => map(cell.x, cell.y), read, read);
};

describe("createEdgeReader", () => {
  it("stays between the least and the most of the map around", async () => {
    await fc.assert(
      fc.property(
        ...([side, side, place, fc.nat(), fraction, fraction] as const),
        (width, height, [x, y], seed, one, other) => {
          const isOne = (a: number, b: number) =>
            ((a * 7 + b * 13 + seed) ^ (a * b)) % 3 === 0;
          const read = readerOf(
            (a, b) => (isOne(a, b) ? one : other),
            (a, b) => [a, b, isOne(a * 50, b * 50) ? 1 : 0],
          );
          const value = read(d.vec2f(x, y), d.vec2f(width, height));
          expect(value).toBeGreaterThanOrEqual(Math.min(one, other) - 1e-6);
          expect(value).toBeLessThanOrEqual(Math.max(one, other) + 1e-6);
        },
      ),
    );
  });

  it("puts an edge where the photo has it, not where the map does", async () => {
    // Up to a cell off, which is what a small map gets wrong.
    const off = fc.double({ min: -1, max: 1, noNaN: true });
    const edge = fc.integer({ min: 10, max: 30 });
    const step = fc.double({ min: 0.35, max: 1, noNaN: true });
    await fc.assert(
      fc.property(edge, off, fraction, step, (at, by, y, contrast) => {
        const cells = 40;
        const read = readerOf(
          (cell) => (cell + 0.5 < at + by ? 1 : 0),
          (x) => [x * cells < at ? contrast : 0, 0, 0],
        );
        const value = (x: number) =>
          read(d.vec2f(x / cells, y), d.vec2f(cells, cells));
        expect(value(at - 0.4)).toBeGreaterThan(0.5);
        expect(value(at + 0.4)).toBeLessThan(0.5);
      }),
    );
  });
});

describe("weightOf", () => {
  it("is something always, and less for what is further or unlike", async () => {
    const away = fc.tuple(
      fc.double({ min: -3, max: 3, noNaN: true }),
      fc.double({ min: -3, max: 3, noNaN: true }),
    );
    await fc.assert(
      fc.property(away, color, fraction, ([x, y], [r, g, b], by) => {
        const weight = weightOf(d.vec2f(x, y), d.vec3f(r, g, b));
        expect(weight).toBeGreaterThan(0);
        expect(
          weightOf(d.vec2f(x, y).mul(by), d.vec3f(r, g, b)),
        ).toBeGreaterThanOrEqual(weight);
        expect(
          weightOf(d.vec2f(x, y), d.vec3f(r, g, b).mul(by)),
        ).toBeGreaterThanOrEqual(weight);
      }),
    );
  });
});

describe("peopleFragment", () => {
  it("is a shader", () => {
    expect(tgpu.resolve([peopleFragment])).toContain("fn peopleFragment");
  });
});
