import type { ReshapeStroke } from "../graph/overlay";
import type { Move } from "./reshape";
import { Schema } from "effect";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyPlace, anyReshape, anyReshapeStroke } from "../../testings/reshape";
import { ReshapeStrokeSchema } from "../graph/overlay";
import {
  addMoves,
  createFieldMaker,
  createWayReader,
  emptyField,
  movesOf,
  shownBoxOf,
  shownPlaceOf,
  sourceOf,
  takenPlaceOf,
} from "./reshape";

const side = fc.integer({ min: 400, max: 4000 });
const photos = fc.record({ width: side, height: side });
const aspectOf = ({ width, height }: { width: number; height: number }) =>
  width / height;

/** How far apart two places are, in photo heights. */
const apart = (
  a: readonly [number, number],
  b: readonly [number, number],
  aspect: number,
) => Math.hypot((a[0] - b[0]) * aspect, a[1] - b[1]);

const strokeOf = (
  kind: ReshapeStroke["kind"],
  ...points: number[]
): ReshapeStroke => ({ kind, size: 0.2, strength: 1, points });

/** Up to a height from the middle, to where a circle of 0.2 is on the photo. */
const middle = fc.double({ min: 0.42, max: 0.58, noNaN: true });

describe("a bent photo", () => {
  it("still has every place of the photo, and each of them once", async () => {
    await fc.assert(
      fc.property(photos, anyReshape, anyPlace, (photo, strokes, place) => {
        const aspect = aspectOf(photo);
        const moves = movesOf(strokes, photo);
        const taken = takenPlaceOf(moves, place, aspect);
        const shown = shownPlaceOf(moves, taken, aspect);
        expect(apart(shown, place, aspect)).toBeLessThan(1e-4);
        const back = takenPlaceOf(
          moves,
          shownPlaceOf(moves, place, aspect),
          aspect,
        );
        expect(apart(back, place, aspect)).toBeLessThan(1e-4);
      }),
    );
  });

  it("fills its frame, and its edges stay edges", async () => {
    const edge = fc.constantFrom(0, 1);
    await fc.assert(
      fc.property(
        ...[photos, anyReshape, anyPlace, edge],
        (photo, strokes, [x, y], side) => {
          const aspect = aspectOf(photo);
          const moves = movesOf(strokes, photo);
          for (const value of takenPlaceOf(moves, [x, y], aspect)) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
          expect(takenPlaceOf(moves, [side, y], aspect)[0]).toBe(side);
          expect(takenPlaceOf(moves, [x, side], aspect)[1]).toBe(side);
        },
      ),
    );
  });

  it("is never folded or torn: a move keeps what is near near", async () => {
    const near = fc.double({ min: -1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        ...[photos, anyReshapeStroke, anyPlace, near, near],
        (photo, stroke, place, across, down) => {
          const aspect = aspectOf(photo);
          const other = [
            place[0] + (across * stroke.size) / aspect,
            place[1] + down * stroke.size,
          ] as const;
          const before = apart(place, other, aspect);
          for (const move of movesOf([stroke], photo).slice(0, 20)) {
            const [a, b] = [place, other].map((at) => [
              ...sourceOf(move, [at[0]!, at[1]!], aspect),
            ]);
            // What is added to a place changes by less than the place does.
            const change = Math.hypot(
              (a![0]! - b![0]! - place[0] + other[0]) * aspect,
              a![1]! - b![1]! - place[1] + other[1],
            );
            expect(change).toBeLessThanOrEqual(before * 0.75 + 1e-12);
          }
        },
      ),
    );
  });

  it("is as it was where no stroke went", async () => {
    await fc.assert(
      fc.property(photos, anyReshapeStroke, anyPlace, (photo, stroke, at) => {
        const aspect = aspectOf(photo);
        const moves = movesOf([stroke], photo);
        const isFar = moves.every(
          (move) => apart(move.at, at, aspect) >= stroke.size,
        );
        fc.pre(isFar);
        expect(takenPlaceOf(moves, at, aspect)).toEqual(at);
      }),
    );
  });
});

describe("a push", () => {
  it("takes what it started on to where it ends", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(middle, middle), { minLength: 2, maxLength: 4 }),
        (places) => {
          const photo = { width: 1000, height: 1000 };
          const moves = movesOf([strokeOf("push", ...places.flat())], photo);
          const taken = takenPlaceOf(moves, places.at(-1)!, 1);
          expect(apart(taken, places[0]!, 1)).toBeLessThan(1e-9);
        },
      ),
    );
  });

  it("does nothing while it stays where it is", async () => {
    await fc.assert(
      fc.property(photos, anyPlace, (photo, place) => {
        expect(movesOf([strokeOf("push", ...place)], photo)).toEqual([]);
      }),
    );
  });
});

describe("a tap", () => {
  it("makes what is under it larger, or smaller", async () => {
    const angle = fc.double({ min: 0, max: 2 * Math.PI, noNaN: true });
    await fc.assert(
      fc.property(photos, middle, middle, angle, (photo, x, y, turn) => {
        const aspect = aspectOf(photo);
        // Of a photo that is so high, a circle can be wider than it.
        fc.pre(aspect > 0.7);
        const by = [Math.cos(turn) * 0.02, Math.sin(turn) * 0.02] as const;
        const beside = [x + by[0] / aspect, y + by[1]] as const;
        const lengthWith = (kind: "grow" | "shrink") => {
          const moves = movesOf([strokeOf(kind, x, y)], photo);
          const from = takenPlaceOf(moves, [x, y], aspect);
          expect(apart(from, [x, y], aspect)).toBeLessThan(1e-9);
          return apart(takenPlaceOf(moves, beside, aspect), from, aspect);
        };
        // Less of the photo in the same place is that part made larger.
        expect(lengthWith("grow")).toBeLessThan(0.02 * 0.85);
        expect(lengthWith("shrink")).toBeGreaterThan(0.02 * 1.15);
      }),
    );
  });
});

describe("the box around a place", () => {
  it("holds what it held before it was bent", async () => {
    await fc.assert(
      fc.property(
        ...[photos, anyReshape, anyPlace, anyPlace, anyPlace],
        (photo, strokes, a, b, [across, down]) => {
          const aspect = aspectOf(photo);
          const moves = movesOf(strokes, photo);
          const low = [Math.min(a[0], b[0]), Math.min(a[1], b[1])] as const;
          const high = [Math.max(a[0], b[0]), Math.max(a[1], b[1])] as const;
          const inside = [
            low[0] + (high[0] - low[0]) * across,
            low[1] + (high[1] - low[1]) * down,
          ] as const;
          const shown = shownPlaceOf(moves, inside, aspect);
          const box = shownBoxOf(moves, { low, high }, aspect);
          for (const axis of [0, 1] as const) {
            expect(shown[axis]).toBeGreaterThan(box.low[axis] - 1e-6);
            expect(shown[axis]).toBeLessThan(box.high[axis] + 1e-6);
          }
        },
      ),
    );
  });
});

/** Reads a field as the shader does. */
function wayIn(
  { width, height, ways }: ReturnType<typeof emptyField>,
  [x, y]: readonly [number, number],
) {
  const read = createWayReader((index) =>
    d.vec2f(ways[index * 2]!, ways[index * 2 + 1]!),
  );
  return read(d.vec2f(x, y), d.vec2u(width, height));
}

/** `toEqual` takes seconds for the half a million numbers of a field. */
const sameWays = (one: Float32Array, other: Float32Array) =>
  one.length === other.length &&
  one.every((way, index) => Object.is(way, other[index]));

describe("the field that shaders read", () => {
  it("goes where the moves go", { timeout: 60_000 }, async () => {
    await fc.assert(
      fc.property(photos, anyReshape, anyPlace, (photo, strokes, place) => {
        const aspect = aspectOf(photo);
        const moves: readonly Move[] = movesOf(strokes, photo);
        const field = addMoves(emptyField(photo), moves, aspect);
        const way = wayIn(field, place);
        const found = [place[0] + way.x, place[1] + way.y] as const;
        const taken = takenPlaceOf(moves, place, aspect);
        // As far as the places that are kept are apart from each other.
        const step = Math.max(aspect, 1) / 512;
        expect(apart(found, taken, aspect)).toBeLessThan(step);
      }),
      { numRuns: 40 },
    );
  });

  it(
    "is the same when strokes come one by one",
    { timeout: 60_000 },
    async () => {
      await fc.assert(
        fc.property(photos, anyReshape, (photo, strokes) => {
          const make = createFieldMaker();
          const bendsOf = (some: readonly ReshapeStroke[]) => ({
            moves: movesOf(some, photo),
            settled: movesOf(some.slice(0, -1), photo).length,
          });
          const drawn = strokes.map((_, i) =>
            make(bendsOf(structuredClone(strokes.slice(0, i + 1))), photo),
          );
          const last = drawn.at(-1) ?? make(bendsOf([]), photo);
          const whole = createFieldMaker()(bendsOf(strokes), photo);
          expect(sameWays(whole.ways, last.ways)).toBe(true);
          // Undone, back to the first.
          if (strokes.length > 0) {
            const first = make(bendsOf(strokes.slice(0, 1)), photo);
            expect(sameWays(first.ways, drawn[0]!.ways)).toBe(true);
          }
        }),
        { numRuns: 15 },
      );
    },
  );

  it("is nothing where nothing is bent", () => {
    const read = createWayReader(() => d.vec2f(1));
    const way = read(d.vec2f(0.5), d.vec2u(0));
    expect([way.x, way.y]).toEqual([0, 0]);
  });
});

describe("a stroke from elsewhere", () => {
  const isStroke = Schema.is(ReshapeStrokeSchema);

  it("is one only when it can be drawn", async () => {
    const outside = fc.oneof(
      fc.double({ min: 2.001 }),
      fc.double({ max: -1.001, noNaN: true }),
      fc.constantFrom(Number.NaN, Infinity),
    );
    await fc.assert(
      fc.property(anyReshapeStroke, outside, (stroke, value) => {
        expect(isStroke(stroke)).toBe(true);
        expect(isStroke({ ...stroke, size: value })).toBe(false);
        expect(isStroke({ ...stroke, strength: value })).toBe(false);
        expect(isStroke({ ...stroke, points: [value, 0] })).toBe(false);
      }),
    );
  });
});
