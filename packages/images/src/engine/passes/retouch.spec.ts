import type { Spot } from "../graph/overlay";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { packCells } from "../fill/cells";
import { frameCrop } from "../plugins/crop";
import { coverOf } from "./brush";
import { frameUvOf } from "./framing";
import { movesOf } from "./reshape";
import { anyReshape } from "./reshape-fixture";
import {
  boxOf,
  compareEdges,
  createHealer,
  outlineOf,
  placeSpots,
  spotFragment,
  spotPieces,
  spotVertex,
  storedPlaceOf,
} from "./retouch";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const fraction = within(0, 1);
const level = within(-1, 1);
const color = fc.tuple(level, level, level);
const side = fc.integer({ min: 500, max: 9000 });
const photos = fc.record({ width: side, height: side });
const step = within(-0.1, 0.1);

/** Round ones, and strokes of a few points. */
const spots: fc.Arbitrary<Spot> = fc
  .record({
    ...{ x: fraction, y: fraction, fromX: fraction, fromY: fraction },
    size: within(0.005, 0.1),
    clone: fc.boolean(),
    path: fc.array(fc.tuple(step, step), { maxLength: 5 }),
  })
  .map(({ path, ...spot }) =>
    path.length > 0 ? { ...spot, path: path.flat() } : spot,
  );

/** The spot, a place inside of it, and how far from its edge that is. */
const shapes = fc
  .record({ spot: spots, photo: photos, pick: fc.nat(), along: fraction })
  .chain(({ spot, photo, pick, along }) =>
    fc.tuple(within(0, 0.8), fraction).map(([part, turn]) => {
      const pieces = spotPieces(spot, photo);
      const { start, end } = pieces[pick % pieces.length]!;
      const [away, angle] = [part * spot.size, turn * 2 * Math.PI];
      const place = d.vec2f(
        start.x + (end.x - start.x) * along + away * Math.cos(angle),
        start.y + (end.y - start.y) * along + away * Math.sin(angle),
      );
      return { spot, photo, pieces, place };
    }),
  );

/** A healer for what the edge differs by, by place. */
const healerOf = (
  { places }: ReturnType<typeof outlineOf>,
  change: (at: readonly [number, number], index: number) => d.v3f,
) => {
  const edges = places.map(({ at, weight }, index) => ({
    ...{ at: d.vec2f(...at), spot: 0, weight },
    change: change(at, index),
  }));
  const heal = createHealer((index) => edges[index]!);
  return (place: d.v2f) => heal(0, edges.length, place);
};

describe("outlineOf", () => {
  it("goes around the spot, never through it", async () => {
    await fc.assert(
      fc.property(shapes, ({ spot, pieces }) => {
        const { places, spacing } = outlineOf(pieces, spot.size);
        expect(places.length).toBeGreaterThan(8);
        // Close together, unless the stroke is too long for so many places.
        const around = pieces.reduce(
          (sum, { start, end }) =>
            sum + 2 * Math.hypot(end.x - start.x, end.y - start.y),
          2 * Math.PI * spot.size,
        );
        expect(spacing).toBeLessThan(Math.max(spot.size, around / 1000));
        for (const { at } of places) {
          const away = Math.min(
            ...pieces.map(({ start, end }) => {
              const [x, y] = [end.x - start.x, end.y - start.y];
              const from = [at[0] - start.x, at[1] - start.y] as const;
              const along =
                (from[0] * x + from[1] * y) / Math.max(x * x + y * y, 1e-20);
              const nearest = Math.min(Math.max(along, 0), 1);
              return Math.hypot(from[0] - x * nearest, from[1] - y * nearest);
            }),
          );
          expect(away / spot.size).toBeCloseTo(1, 1);
        }
      }),
    );
  });
});

describe("createHealer", () => {
  it("adds what the edges differ by when that is the same all around", async () => {
    await fc.assert(
      fc.property(color, shapes, (change, { spot, pieces, place }) => {
        const outline = outlineOf(pieces, spot.size);
        const added = healerOf(outline, () => d.vec3f(...change))(place);
        change.forEach((value, i) => {
          expect(added[i as 0 | 1 | 2]).toBeCloseTo(value, 4);
        });
      }),
    );
  });

  it("goes on evenly with light that falls off across a round spot", async () => {
    // The kernel is exact for any slope, given enough places on the edge.
    await fc.assert(
      fc.property(shapes, level, level, level, (shape, base, right, down) => {
        const { path: _, ...spot } = shape.spot;
        const { size } = spot;
        const pieces = spotPieces(spot, shape.photo);
        const { start } = pieces[0]!;
        const slope = (x: number, y: number) =>
          base + (right * (x - start.x) + down * (y - start.y)) / size;
        const heal = healerOf(outlineOf(pieces, size), ([x, y]) =>
          d.vec3f(slope(x, y)),
        );
        const place = start.add(d.vec2f(0.4 * size, -0.6 * size));
        const change = heal(place).x;
        expect(Math.abs(change - slope(place.x, place.y))).toBeLessThan(0.02);
      }),
    );
  });

  it("stays between the least and the most of the edge", async () => {
    const levels = fc.array(level, { minLength: 7, maxLength: 7 });
    await fc.assert(
      fc.property(levels, shapes, (edge, { spot, pieces, place }) => {
        const outline = outlineOf(pieces, spot.size);
        const heal = healerOf(outline, (_, i) => d.vec3f(edge[i % 7]!));
        const { x } = heal(place);
        expect(x).toBeGreaterThanOrEqual(Math.min(...edge) - 1e-5);
        expect(x).toBeLessThanOrEqual(Math.max(...edge) + 1e-5);
      }),
    );
  });

  it("is close to the edge's own difference near the edge", async () => {
    await fc.assert(
      fc.property(shapes, ({ spot, pieces }) => {
        const outline = outlineOf(pieces, spot.size);
        const [x, y] = outline.places[0]!.at;
        // Bright by one place of the edge, and dark elsewhere.
        const heal = healerOf(outline, (at) => {
          const away = Math.hypot(at[0] - x, at[1] - y);
          return d.vec3f(away < spot.size * 0.1 ? 1 : 0);
        });
        expect(heal(d.vec2f(x, y)).x).toBeGreaterThan(0.9);
      }),
    );
  });
});

const cut = within(0, 0.4);
const crops = fc.record({
  ...{ left: cut, top: cut, right: cut, bottom: cut },
  angle: within(-45, 45),
  ...{ turns: fc.nat(3), mirrored: fc.nat(1) },
});

describe("boxOf", () => {
  it("has all of the spot in it, however the photo lies or is bent", async () => {
    await fc.assert(
      fc.property(shapes, crops, anyReshape, (shape, crop, strokes) => {
        const { spot, photo, pieces, place } = shape;
        fc.pre(pieces.some((piece) => coverOf(piece, place) > 0));
        const moves = movesOf(strokes, photo);
        const bent = { moves, aspect: photo.width / photo.height };
        const framing = { ...frameCrop(photo, crop), bent };
        const box = boxOf(pieces, spot.size, framing, photo);
        const aspect = photo.width / photo.height;
        const [u, v] = frameUvOf(framing, [place.x / aspect, place.y]);
        expect(u).toBeGreaterThanOrEqual(box.x);
        expect(v).toBeGreaterThanOrEqual(box.y);
        expect(u).toBeLessThanOrEqual(box.z);
        expect(v).toBeLessThanOrEqual(box.w);
      }),
    );
  });
});

describe("placeSpots", () => {
  it("gives each spot its own pieces and edge", async () => {
    await fc.assert(
      fc.property(fc.array(spots, { maxLength: 5 }), photos, (list, photo) => {
        const { places, pieces, edges } = placeSpots(list, photo);
        let [piece, edge] = [0, 0];
        places.forEach((place, i) => {
          expect(place.firstPiece).toBe(piece);
          expect(place.firstEdge).toBe(edge);
          piece += place.pieces;
          edge += place.edges;
          expect(
            edges.slice(place.firstEdge, edge).every(({ spot }) => spot === i),
          ).toBe(true);
          const { x, y } = pieces[place.firstPiece]!.start;
          expect(x).toBeCloseTo((list[i]!.x * photo.width) / photo.height, 4);
          expect(y).toBeCloseTo(list[i]!.y, 5);
        });
        expect([pieces.length, edges.length]).toEqual([piece, edge]);
      }),
    );
  });
});

describe("placeSpots with removed objects", () => {
  const cell = fc.record({
    ...{ column: fc.nat(9), row: fc.nat(9) },
    ...{ across: fc.integer(), down: fc.nat(99) },
    change: fc.constant([0, 0, 0] as const),
  });
  const fills = fc
    .array(cell, { minLength: 1, maxLength: 9 })
    .map((list) => ({ left: 0, top: 0, step: 0.01, cells: packCells(list) }));
  const some = fc.tuple(spots, fc.option(fills)).map(([spot, fill]) => ({
    ...{ ...spot, ...(fill && { fill }) },
  }));

  it("gives each its own squares, and no edge to compare", async () => {
    await fc.assert(
      fc.property(fc.array(some, { maxLength: 5 }), photos, (list, photo) => {
        const { places, cells } = placeSpots(list, photo);
        let first = 0;
        places.forEach((place, i) => {
          const isRemoval = list[i]!.fill !== undefined;
          expect(place.columns > 0).toBe(isRemoval);
          expect(place.edges > 0).toBe(!isRemoval);
          expect(place.firstCell).toBe(first);
          first += place.columns * place.rows;
        });
        expect(cells).toHaveLength(first);
      }),
    );
  });
});

describe("storedPlaceOf", () => {
  it("turns a photo by quarters, four of which are none", async () => {
    await fc.assert(
      fc.property(fraction, fraction, fc.nat(3), (x, y, turned) => {
        const once = storedPlaceOf(turned, [x, y]);
        const [backX, backY] = storedPlaceOf(4 - turned, once);
        expect(backX).toBeCloseTo(x, 6);
        expect(backY).toBeCloseTo(y, 6);
      }),
    );
  });
});

describe("the retouch shaders", () => {
  it("compile", () => {
    const wgsl = tgpu.resolve([spotVertex, spotFragment, compareEdges]);
    for (const name of ["spotVertex", "spotFragment", "compareEdges"]) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
