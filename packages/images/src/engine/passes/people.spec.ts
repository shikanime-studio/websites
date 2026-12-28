import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { MostPoints } from "../graph/people";
import { anyOutlines } from "../graph/people-fixture";
import {
  createEdgeReader,
  createLineReader,
  lineFragment,
  lineOf,
  lineVertex,
  peopleFragment,
  weightOf,
} from "./people";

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

/** A closed line around a place, with corners at these distances from it. */
const ring = fc.record({
  middle: place,
  away: fc.array(fc.double({ min: 0.05, max: 0.4, noNaN: true }), {
    minLength: 3,
    maxLength: 20,
  }),
});
type Ring = typeof ring extends fc.Arbitrary<infer T> ? T : never;
const loopOf = ({ middle: [x, y], away }: Ring, by = 1) =>
  away.map((far, i): [number, number] => {
    const turn = (i / away.length) * 2 * Math.PI;
    return [x + Math.cos(turn) * far * by, y + Math.sin(turn) * far * by];
  });
const size = fc.record({
  width: fc.integer({ min: 16, max: 4096 }),
  height: fc.integer({ min: 16, max: 4096 }),
});
/** How far a place is from an outline, in heights of the photo. */
const awayFrom = (
  loops: Parameters<typeof lineOf>[0]["loops"],
  photo: { width: number; height: number },
  [x, y]: readonly [number, number],
) => {
  const { edges, count, aspect } = lineOf({ loops, soft: 0 }, photo);
  return createLineReader((index) => edges[index]!)(
    d.vec2f(x * aspect, y),
    count,
  );
};

describe("createLineReader", () => {
  it("is inside around the middle, outside beyond, and zero on the line", async () => {
    await fc.assert(
      fc.property(ring, size, fc.nat(), (one, photo, nth) => {
        const loop = loopOf(one);
        expect(awayFrom([loop], photo, one.middle)).toBeLessThan(0);
        const corner = nth % loop.length;
        expect(Math.abs(awayFrom([loop], photo, loop[corner]!))).toBeLessThan(
          1e-4,
        );
        const beyond = loopOf(one, 1.5)[corner]!;
        expect(awayFrom([loop], photo, beyond)).toBeGreaterThan(0);
      }),
    );
  });

  it("leaves out what is in a second line inside of the first", async () => {
    await fc.assert(
      fc.property(ring, size, fc.nat(), (one, photo, nth) => {
        const loops = [loopOf(one), loopOf(one, 0.5)];
        expect(awayFrom(loops, photo, one.middle)).toBeGreaterThan(0);
        const between = loopOf(one, 0.75)[nth % one.away.length]!;
        expect(awayFrom(loops, photo, between)).toBeLessThan(0);
      }),
    );
  });

  it("changes by no more than the distance between two places", async () => {
    await fc.assert(
      fc.property(ring, place, place, (one, a, b) => {
        const photo = { width: 100, height: 100 };
        const [there, here] = [a, b].map((at) =>
          awayFrom([loopOf(one)], photo, at),
        );
        expect(Math.abs(there! - here!)).toBeLessThan(
          Math.hypot(a[0] - b[0], a[1] - b[1]) + 1e-3,
        );
      }),
    );
  });
});

describe("lineOf", () => {
  it("has a box around all that shows, within the photo", async () => {
    await fc.assert(
      fc.property(anyOutlines(1), size, (outlines, photo) => {
        for (const outline of outlines) {
          const { box, edges, count, soft, aspect } = lineOf(outline, photo);
          expect(edges).toHaveLength(MostPoints);
          expect(soft * photo.height).toBeGreaterThanOrEqual(0.75 - 1e-6);
          expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
          expect(Math.max(box.z, box.w)).toBeLessThanOrEqual(1);
          for (const { x, y } of edges.slice(0, count)) {
            const at = [x / aspect, y] as const;
            if (at.some((value) => value < 0 || value > 1)) continue;
            expect(at[0]).toBeGreaterThanOrEqual(box.x - 1e-5);
            expect(at[1]).toBeGreaterThanOrEqual(box.y - 1e-5);
            expect(at[0]).toBeLessThanOrEqual(box.z + 1e-5);
            expect(at[1]).toBeLessThanOrEqual(box.w + 1e-5);
          }
        }
      }),
    );
  });
});

describe("the shaders", () => {
  it("compile", () => {
    const code = tgpu.resolve([peopleFragment, lineVertex, lineFragment]);
    for (const name of ["peopleFragment", "lineVertex", "lineFragment"]) {
      expect(code).toContain(`fn ${name}`);
    }
  });
});
