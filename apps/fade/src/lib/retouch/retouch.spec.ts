import type { Point } from "../photos/zoom";
import type { ColorReader, SpotShape } from "./retouch";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  chooseSource,
  defaultSpot,
  extendStroke,
  keepOn,
  newSpot,
  patchSpot,
  simplify,
  spotsFor,
} from "./retouch";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const fraction = within(0, 1);
const place: fc.Arbitrary<Point> = fc.record({ x: fraction, y: fraction });
const side = fc.integer({ min: 100, max: 9000 });
const photo = fc.record({ width: side, height: side });
const radius = within(0.005, 0.2);
const gray: ColorReader = () => [90, 90, 90];
const healing = { size: defaultSpot.size, clone: false };
const round = (size: number): SpotShape => ({ size });

/** The places a shape covers the middle of, seen from the first. */
const offsetsOf = ({ path = [] }: SpotShape) => [
  [0, 0] as const,
  ...Array.from(
    { length: path.length / 2 },
    (_, i) => [path[i * 2]!, path[i * 2 + 1]!] as const,
  ),
];
const step = within(-0.1, 0.1);
const shape = fc
  .record({
    size: within(0.005, 0.03),
    path: fc.array(fc.tuple(step, step), { maxLength: 4 }),
  })
  .map(({ size, path }): SpotShape => ({ size, path: path.flat() }));

/** How far a place is from the line between two others, in photo heights. */
const awayFrom = (at: Point, a: Point, b: Point) =>
  Math.min(
    ...Array.from({ length: 101 }, (_, i) =>
      Math.hypot(
        a.x + ((b.x - a.x) * i) / 100 - at.x,
        a.y + ((b.y - a.y) * i) / 100 - at.y,
      ),
    ),
  );

describe("keepOn", () => {
  it("leaves all of a shape on the photo, and moves none that is", async () => {
    await fc.assert(
      fc.property(place, shape, photo, (at, spot, frame) => {
        const kept = keepOn(at, spot, frame);
        const wide = (spot.size * frame.height) / frame.width;
        fc.pre(wide < 0.25);
        for (const [x, y] of offsetsOf(spot)) {
          expect(kept.x + x).toBeGreaterThanOrEqual(wide - 1e-9);
          expect(kept.x + x).toBeLessThanOrEqual(1 - wide + 1e-9);
          expect(kept.y + y).toBeGreaterThanOrEqual(spot.size - 1e-9);
          expect(kept.y + y).toBeLessThanOrEqual(1 - spot.size + 1e-9);
        }
        expect(keepOn(kept, spot, frame)).toEqual(kept);
      }),
    );
  });
});

const long = fc.integer({ min: 1000, max: 2000 });
const usual = fc.record({ width: long, height: long });

describe("chooseSource", () => {
  it("is on the photo, and not on the blemish", async () => {
    await fc.assert(
      fc.property(place, shape, usual, (at, spot, frame) => {
        const from = chooseSource(at, spot, frame, gray);
        const kept = keepOn(from, spot, frame);
        expect(kept.x).toBeCloseTo(from.x, 9);
        expect(kept.y).toBeCloseTo(from.y, 9);
        // One that is about as large as the photo has nowhere to go.
        const aspect = frame.width / frame.height;
        const isInside = Math.min(at.x, at.y, 1 - at.x, 1 - at.y) > 0.45;
        fc.pre(isInside || offsetsOf(spot).length === 1);
        const all = offsetsOf(spot);
        for (const [x, y] of all) {
          for (const [toX, toY] of all) {
            const apart = Math.hypot(
              (from.x + x - at.x - toX) * aspect,
              from.y + y - at.y - toY,
            );
            expect(apart).toBeGreaterThan(1.99 * spot.size);
          }
        }
      }),
    );
  });

  it("stays on the side of an edge that the blemish is on", async () => {
    const near = within(0.2, 0.8);
    await fc.assert(
      fc.property(near, near, fc.boolean(), (x, y, isLeft) => {
        const frame = { width: 1000, height: 1000 };
        const size = 0.02;
        // Dark on one side of a line that just misses the blemish.
        const line = isLeft ? x + size * 1.5 : x - size * 1.5;
        const halves: ColorReader = (at) =>
          at.x < line ? [20, 20, 20] : [220, 220, 220];
        const from = chooseSource({ x, y }, round(size), frame, halves);
        expect(from.x < line).toBe(isLeft);
      }),
    );
  });

  it("covers a wire with what is beside it, not with the wire", () => {
    const frame = { width: 1500, height: 1000 };
    // Across all of the photo, at a third of its height.
    const wire: ColorReader = ({ y }) =>
      Math.abs(y - 0.3) < 0.004 ? [10, 10, 10] : [180, 200, 220];
    const spot = { size: 0.01, path: [0.4, 0] };
    const from = chooseSource({ x: 0.3, y: 0.3 }, spot, frame, wire);
    expect(Math.abs(from.y - 0.3)).toBeGreaterThan(0.014);
  });
});

const strokes = fc
  .tuple(place, fc.array(place, { maxLength: 12 }))
  .map(([first, rest]): [Point, ...Point[]] => [first, ...rest]);

describe("extendStroke", () => {
  it("goes on from what was there, near every place, on the photo", async () => {
    const anywhere = fc.record({ x: within(-1, 2), y: within(-1, 2) });
    await fc.assert(
      fc.property(
        ...[strokes, fc.array(anywhere, { maxLength: 9 }), radius, photo],
        (stroke, places, size, frame) => {
          const longer = extendStroke(stroke, places, size, frame);
          expect(longer.slice(0, stroke.length)).toEqual(stroke);
          const aspect = frame.width / frame.height;
          for (const { x, y } of places) {
            const [toX, toY] = [x, y].map((value) =>
              Math.min(Math.max(value, 0), 1),
            ) as [number, number];
            const away = longer.map((at) =>
              Math.hypot((at.x - toX) * aspect, at.y - toY),
            );
            expect(Math.min(...away)).toBeLessThan(size * 0.15 + 1e-9);
          }
        },
      ),
    );
  });
});

describe("simplify", () => {
  it("keeps the ends, and stays close to every place", async () => {
    await fc.assert(
      fc.property(strokes, within(0, 0.3), (path, most) => {
        const shorter = simplify(path, most);
        expect(shorter[0]).toEqual(path[0]);
        expect(shorter.at(-1)).toEqual(path.at(-1));
        expect(shorter.length).toBeLessThanOrEqual(path.length);
        for (const at of path) {
          const away = shorter.map((from, i) =>
            awayFrom(at, from, shorter[i + 1] ?? from),
          );
          expect(Math.min(...away)).toBeLessThan(most + 0.02);
        }
      }),
    );
  });
});

describe("newSpot", () => {
  it("goes where the stroke went, and is round when it stayed", async () => {
    await fc.assert(
      fc.property(strokes, usual, (stroke, frame) => {
        const spot = newSpot(stroke, healing, frame, gray);
        const [first] = stroke;
        expect([spot.x, spot.y]).toEqual([first.x, first.y]);
        const [x, y] = offsetsOf(spot).at(-1)!;
        expect(first.x + x).toBeCloseTo(stroke.at(-1)!.x, 4);
        expect(first.y + y).toBeCloseTo(stroke.at(-1)!.y, 4);
        expect("path" in spot).toBe(stroke.length > 1);
      }),
    );
  });
});

describe("patchSpot", () => {
  it("changes that spot only, and keeps its source on the photo", async () => {
    const places = fc.array(place, { minLength: 1, maxLength: 5 });
    const pick = fc.nat(4);
    await fc.assert(
      fc.property(places, pick, place, photo, (list, at, to, frame) => {
        const index = at % list.length;
        const spots = list.map((one) => newSpot([one], healing, frame, gray));
        const patch = { fromX: to.x, fromY: to.y };
        const next = patchSpot(spots, index, patch, frame);
        const kept = keepOn(to, defaultSpot, frame);
        next.forEach((spot, i) => {
          const source = { fromX: kept.x, fromY: kept.y };
          expect(spot).toEqual(
            i === index ? { ...spots[i], ...source } : spots[i],
          );
        });
      }),
    );
  });
});

describe("spotsFor", () => {
  const blemish = fc.record({
    ...{ x: fraction, y: fraction },
    size: within(0.002, 0.02),
  });

  it("covers each blemish that no spot is on, once", async () => {
    await fc.assert(
      fc.property(fc.array(blemish, { maxLength: 8 }), photo, (list, size) => {
        const spots = spotsFor(list, [], size, gray);
        expect(spots.map(({ x, y }) => ({ x, y }))).toEqual(
          list.map(({ x, y }) => ({ x, y })),
        );
        expect(spotsFor(list, spots, size, gray)).toEqual([]);
      }),
    );
  });

  it("does not take one blemish to cover another", async () => {
    // The finder keeps them apart.
    const apart = fc.uniqueArray(blemish, {
      maxLength: 6,
      comparator: (a, b) =>
        Math.hypot((a.x - b.x) * 1.5, a.y - b.y) < a.size + b.size,
    });
    await fc.assert(
      fc.property(apart, (list) => {
        const size = { width: 3000, height: 2000 };
        for (const { fromX, fromY } of spotsFor(list, [], size, gray)) {
          const isClear = list.every(
            (one) =>
              Math.hypot((fromX - one.x) * 1.5, fromY - one.y) >= one.size,
          );
          expect(isClear).toBe(true);
        }
      }),
    );
  });
});
