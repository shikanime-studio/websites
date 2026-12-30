import type { Face } from "../graph/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyWholeFace } from "../graph/people-fixture";
import { sourceOf } from "../passes/reshape";
import { followedFace, movesOfShapes } from "../passes/shape-moves";
import { face } from "./face";

type Pair = readonly [number, number];
type Params = Readonly<Record<string, number>>;

const slider = fc.double({ min: -1, max: 1, noNaN: true });
const lengthOf = ([a, b]: readonly [Pair, Pair], aspect: number) =>
  Math.hypot((b[0] - a[0]) * aspect, b[1] - a[1]);
const sizeOf = ({ eyes }: Face, aspect: number) => lengthOf(eyes, aspect);

const faces = fc
  .double({ min: 0.4, max: 2.5, noNaN: true })
  .chain((aspect) =>
    fc.record({ aspect: fc.constant(aspect), one: anyWholeFace(aspect) }),
  );

/** The moves for a face, as the engine asks for them. */
const movesFor = (one: Face, params: Params, aspect: number) =>
  movesOfShapes(
    [{ modules: { face: params }, mask: { kind: "all" }, opacity: 1 }],
    [face],
    { width: aspect, height: 1, people: { faces: [one], bodies: [] } },
  );
const shaped = (one: Face, params: Params, aspect: number) =>
  followedFace(one, movesFor(one, params, aspect), aspect);

/** From one side of the face to the other, so far from the ears. */
const widthAt = ({ edge }: Face, at: number, aspect: number) =>
  lengthOf([edge[at]!, edge[edge.length - 1 - at]!], aspect);

/** What each slider makes larger. */
const Measures: Record<string, (one: Face, aspect: number) => number> = {
  width: (one, aspect) => widthAt(one, 3, aspect),
  jaw: (one, aspect) => widthAt(one, 7, aspect),
  chin: ({ forehead, chin }, aspect) => lengthOf([forehead, chin], aspect),
  nose: ({ nose }, aspect) => lengthOf(nose, aspect),
  mouth: ({ mouth }, aspect) => lengthOf(mouth, aspect),
  smile: ({ mouth: [left, right], chin }, aspect) =>
    lengthOf([left, chin], aspect) + lengthOf([right, chin], aspect),
};

describe("face", () => {
  it.each(Object.entries(Measures))(
    "has a slider for %s that makes it larger and smaller",
    async (name, measure) => {
      const amounts = fc.double({ min: 0.05, max: 1, noNaN: true });
      await fc.assert(
        fc.property(faces, amounts, ({ aspect, one }, amount) => {
          const after = (value: number) =>
            measure(shaped(one, { [name]: value }, aspect), aspect);
          expect(after(amount)).toBeGreaterThan(measure(one, aspect));
          expect(after(-amount)).toBeLessThan(measure(one, aspect));
        }),
      );
    },
  );

  it("makes eyes larger or smaller, and leaves them where they are", async () => {
    await fc.assert(
      fc.property(faces, slider, ({ aspect, one }, eyes) => {
        fc.pre(Math.abs(eyes) > 0.05);
        const moves = movesFor(one, { eyes }, aspect);
        const beside = 0.1 * sizeOf(one, aspect);
        for (const eye of one.eyes) {
          const lid: Pair = [eye[0], eye[1] + beside];
          const now = followedFace({ ...one, eyes: [eye, lid] }, moves, aspect);
          expect(lengthOf([eye, now.eyes[0]], aspect)).toBeLessThan(1e-9);
          const larger = lengthOf(now.eyes, aspect) - beside;
          expect(Math.sign(larger)).toBe(Math.sign(eyes));
        }
      }),
    );
  });

  const settings = fc.record(
    Object.fromEntries(Object.keys(face.params).map((name) => [name, slider])),
  );

  it("treats both sides of a face alike", async () => {
    await fc.assert(
      fc.property(faces, settings, ({ aspect, one }, params) => {
        const now = shaped(one, params, aspect);
        const [topX, topY] = one.forehead;
        const [endX, endY] = one.chin;
        const long = lengthOf([one.forehead, one.chin], aspect);
        /** How far a place is to the side of the middle of the face. */
        const aside = ([x, y]: Pair) =>
          (((x - topX) * (endY - topY) - (y - topY) * (endX - topX)) * aspect) /
          long;
        const pairs = [
          ...[now.eyes, now.nose, now.mouth],
          ...now.edge
            .slice(0, 10)
            .map((place, i) => [place, now.edge.at(-1 - i)!] as const),
        ];
        const even = 0.01 * sizeOf(one, aspect);
        expect(Math.abs(aside(now.chin))).toBeLessThan(even);
        for (const [left, right] of pairs) {
          expect(Math.abs(aside(left) + aside(right))).toBeLessThan(even);
        }
      }),
    );
  });

  it("never folds a face, whatever the sliders", async () => {
    const near = fc.double({ min: -2, max: 2, noNaN: true });
    const places = fc.tuple(near, near, near, near);
    await fc.assert(
      fc.property(faces, settings, places, ({ aspect, one }, params, away) => {
        const size = sizeOf(one, aspect);
        const [x, y] = one.nose[0];
        const [a, b] = [
          [x + (away[0] * size) / aspect, y + away[1] * size],
          [x + (away[2] * size) / aspect, y + away[3] * size],
        ] as const;
        for (const move of movesFor(one, params, aspect)) {
          const wayFrom = (place: Pair): Pair => {
            const [toX, toY] = sourceOf(move, place, aspect);
            return [toX - place[0], toY - place[1]];
          };
          const change = lengthOf([wayFrom(a), wayFrom(b)], aspect);
          const most = lengthOf([a, b], aspect) * 0.75 + 1e-12;
          expect(change).toBeLessThanOrEqual(most);
        }
      }),
    );
  });
});
