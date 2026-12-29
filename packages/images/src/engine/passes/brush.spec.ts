import type { Stroke } from "../graph/overlay";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import {
  coverOf,
  eraseFragment,
  paintFragment,
  piecesOf,
  strokesToAdd,
  strokeVertex,
} from "./brush";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const aspect = fc.double({ min: 0.3, max: 3, noNaN: true });
const points = fc
  .array(fc.tuple(fraction, fraction), { minLength: 1, maxLength: 6 })
  .map((list) => list.flat());
const stroke: fc.Arbitrary<Stroke> = fc.record({
  erase: fc.boolean(),
  size: fc.double({ min: 0.02, max: 0.5, noNaN: true }),
  softness: fraction,
  points,
});
const strokes = fc.array(stroke, { maxLength: 5 });

/** What the GPU does: the larger value to paint, the smaller to erase. */
const paintOver = (
  mask: number,
  list: readonly Stroke[],
  ratio: number,
  at: d.v2f,
) =>
  list.reduce(
    (below, one) =>
      piecesOf(one, ratio).reduce((value, piece) => {
        const cover = coverOf(piece, at);
        return one.erase ? Math.min(value, 1 - cover) : Math.max(value, cover);
      }, below),
    mask,
  );
const place = (x: number, y: number, ratio: number) => d.vec2f(x * ratio, y);

describe("coverOf", () => {
  it("is all at the points of a stroke, and nothing beyond its size", async () => {
    const far = fc.double({ min: 1.01, max: 9, noNaN: true });
    const turn = fc.double({ min: 0, max: 7, noNaN: true });
    await fc.assert(
      fc.property(stroke, aspect, far, turn, (one, ratio, by, angle) => {
        const pieces = piecesOf(one, ratio);
        for (const piece of pieces) {
          expect(coverOf(piece, piece.start)).toBe(1);
          expect(coverOf(piece, piece.end)).toBeCloseTo(1, 4);
        }
        const [dot] = piecesOf(
          { ...one, points: one.points.slice(0, 2) },
          ratio,
        );
        const away = d.vec2f(Math.cos(angle), Math.sin(angle));
        const beyond = dot!.start.add(away.mul(by * one.size));
        expect(coverOf(dot!, beyond)).toBe(0);
      }),
    );
  });
});

describe("piecesOf", () => {
  it("goes from each point to the next", async () => {
    await fc.assert(
      fc.property(stroke, aspect, (one, ratio) => {
        const pieces = piecesOf(one, ratio);
        const count = one.points.length / 2;
        expect(pieces).toHaveLength(Math.max(1, count - 1));
        pieces.slice(1).forEach(({ start }, i) => {
          expect([...start]).toEqual([...pieces[i]!.end]);
        });
      }),
    );
  });
});

describe("strokesToAdd", () => {
  it("adds up to what painting everything gives", async () => {
    const list = fc.tuple(strokes, points, strokes);
    await fc.assert(
      fc.property(list, aspect, fraction, fraction, (it, ratio, x, y) => {
        const [before, more, after] = it;
        // The last stroke goes on, and others follow.
        const last = before.at(-1);
        const wanted = [
          ...before.slice(0, -1),
          ...(last ? [{ ...last, points: [...last.points, ...more] }] : []),
          ...after,
        ];
        const added = strokesToAdd(before, wanted)!;
        const at = place(x, y, ratio);
        const once = paintOver(0, wanted, ratio, at);
        const twice = paintOver(
          paintOver(0, before, ratio, at),
          ...([added, ratio, at] as const),
        );
        expect(twice).toBeCloseTo(once, 6);
        expect(strokesToAdd(wanted, wanted)).toEqual([]);
      }),
    );
  });

  it("starts over when a stroke is gone or another", async () => {
    await fc.assert(
      fc.property(strokes, stroke, stroke, (list, one, other) => {
        fc.pre(JSON.stringify(one) !== JSON.stringify(other));
        expect(strokesToAdd([...list, one], list)).toBeNull();
        const replaced = { ...other, size: one.size + 1 };
        expect(strokesToAdd([...list, one], [...list, replaced])).toBeNull();
      }),
    );
  });
});

describe("the brush", () => {
  it("compiles to shaders", () => {
    const wgsl = tgpu.resolve([strokeVertex, paintFragment, eraseFragment]);
    for (const name of ["strokeVertex", "paintFragment", "eraseFragment"]) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
