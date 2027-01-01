import type { CropParams, Framing, Overlay } from "@shikanime-studio/images";
import type { Aspect, Sides } from "./crop";
import { frameCrop, overlaysOf, SmallestCrop } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  aspectOf,
  Aspects,
  cropOf,
  fitRatio,
  flipHorizontally,
  flipVertically,
  Handles,
  isWidest,
  pullHandle,
  ratioOf,
  turnClockwise,
  turnCounterclockwise,
  uncropped,
  withoutCut,
} from "./crop";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
/** A cut that leaves enough on both axes. */
const sides: fc.Arbitrary<Sides> = fc
  .tuple(fraction, fraction, fraction, fraction)
  .map(([a, b, c, e]) => {
    const [width, height] = [0.05 + 0.95 * a, 0.05 + 0.95 * b];
    const [left, top] = [(1 - width) * c, (1 - height) * e];
    return { left, top, right: 1 - width - left, bottom: 1 - height - top };
  });
const values: fc.Arbitrary<CropParams> = fc
  .record({
    sides,
    angle: fc.double({ min: -45, max: 45, noNaN: true }),
    turns: fc.nat(3),
    mirrored: fc.nat(1),
  })
  .map(({ sides: cut, ...turn }) => ({ ...cut, ...turn }));
const side = fc.integer({ min: 200, max: 9000 });
const photo = fc.record({ width: side, height: side });

const width = ({ left, right }: Sides) => 1 - left - right;
const height = ({ top, bottom }: Sides) => 1 - top - bottom;

/** What of the photo is at a place in the frame. */
const look = ({ x, y, center }: Framing, u: number, v: number) =>
  [x, y].map(([a, b], i) => a * (u - 0.5) + b * (v - 0.5) + center[i]!);

const close = (a: readonly number[], b: readonly number[]) =>
  a.forEach((value, i) => expect(value).toBeCloseTo(b[i]!, 6));
const closeCrop = (a: CropParams, b: CropParams) =>
  close(Object.values(a), Object.values(b));

describe("turning and flipping", () => {
  it("does to the picture what it says, cut and straightened or not", async () => {
    const changes = [
      [turnClockwise, (u: number, v: number) => [v, 1 - u]],
      [turnCounterclockwise, (u: number, v: number) => [1 - v, u]],
      [flipHorizontally, (u: number, v: number) => [1 - u, v]],
      [flipVertically, (u: number, v: number) => [u, 1 - v]],
    ] as const;
    await fc.assert(
      fc.property(photo, values, fraction, fraction, (size, before, u, v) => {
        for (const [change, from] of changes) {
          const [a, b] = from(u, v) as [number, number];
          close(
            look(frameCrop(size, change(before)), u, v),
            look(frameCrop(size, before), a, b),
          );
        }
      }),
    );
  });

  it("is undone by doing it again, or four times", async () => {
    const turnedAround = (crop: CropParams) =>
      [1, 2, 3, 4].reduce(turnClockwise, crop);
    await fc.assert(
      fc.property(values, (before) => {
        closeCrop(turnedAround(before), before);
        closeCrop(turnCounterclockwise(turnClockwise(before)), before);
        closeCrop(flipHorizontally(flipHorizontally(before)), before);
        closeCrop(flipVertically(flipVertically(before)), before);
      }),
    );
  });
});

describe("pullHandle", () => {
  const handle = fc.constantFrom({ x: 0, y: 0 } as const, ...Handles);
  const pull = fc.double({ min: -2, max: 2, noNaN: true });
  const ratio = fc.double({ min: 0.3, max: 3, noNaN: true });

  it("stays in the photo and leaves something of it", async () => {
    const shape = fc.option(ratio);
    await fc.assert(
      fc.property(sides, handle, pull, pull, shape, (cut, at, dx, dy, keep) => {
        const start = keep === null ? cut : fitRatio(cut, keep);
        const after = pullHandle(start, at, dx, dy, keep);
        for (const value of Object.values(after)) {
          expect(value).toBeGreaterThanOrEqual(-1e-9);
        }
        expect(width(after)).toBeGreaterThan(SmallestCrop - 1e-9);
        expect(height(after)).toBeGreaterThan(SmallestCrop - 1e-9);
        if (keep !== null) {
          expect(width(after) / height(after)).toBeCloseTo(keep, 6);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it("moves no side that it does not hold", async () => {
    await fc.assert(
      fc.property(sides, handle, pull, pull, (cut, at, dx, dy) => {
        const after = pullHandle(cut, at, dx, dy, null);
        if (at.x === 0 && at.y === 0) {
          expect(width(after)).toBeCloseTo(width(cut), 9);
          expect(height(after)).toBeCloseTo(height(cut), 9);
          return;
        }
        if (at.x !== -1) expect(after.left).toBeCloseTo(cut.left, 9);
        if (at.x !== 1) expect(after.right).toBeCloseTo(cut.right, 9);
        if (at.y !== -1) expect(after.top).toBeCloseTo(cut.top, 9);
        if (at.y !== 1) expect(after.bottom).toBeCloseTo(cut.bottom, 9);
      }),
    );
  });

  it("follows the pointer for as long as there is room", async () => {
    await fc.assert(
      fc.property(sides, fraction, (cut, part) => {
        const dx = -cut.left * part;
        const after = pullHandle(cut, { x: -1, y: 0 }, dx, 0.3, null);
        expect(after.left).toBeCloseTo(cut.left + dx, 9);
      }),
    );
  });
});

describe("a shape", () => {
  it("is what the rest of the photo gets", async () => {
    const aspect = fc.constantFrom<Aspect[]>(...Aspects);
    await fc.assert(
      fc.property(photo, sides, aspect, (size, cut, wanted) => {
        const ratio = ratioOf(wanted, size);
        if (ratio === null) return;
        const after = fitRatio(cut, ratio);
        const shape =
          (width(after) * size.width) / (height(after) * size.height);
        const [a, b] = (
          wanted === "Original" ? [size.width, size.height] : wanted.split(":")
        ).map(Number) as [number, number];
        expect(shape / (a / b)).toBeCloseTo(1, 6);
        // As large as it gets.
        expect(Math.max(width(after), height(after))).toBeCloseTo(1, 9);
        for (const value of Object.values(after)) {
          expect(value).toBeGreaterThanOrEqual(-1e-9);
        }
      }),
    );
  });
});

describe("withoutCut", () => {
  it("brings the sides back, and changes nothing else", async () => {
    await fc.assert(
      fc.property(values, (crop) => {
        const overlay: Overlay = {
          ...{ mask: { kind: "all" }, opacity: 1 },
          modules: { crop: { ...crop }, light: { exposure: 1 } },
        };
        const [shown] = overlaysOf(withoutCut([overlay]));
        const { left, top, right, bottom } = uncropped;
        const { light } = shown!.modules;
        expect(light).toEqual({ exposure: 1 });
        expect(cropOf(shown!.modules)).toEqual({
          ...crop,
          ...{ left, top, right, bottom },
        });
      }),
    );
  });
});

describe("what a crop says by itself", () => {
  const shape = fc.constantFrom(...Aspects.filter((one) => one !== "Free"));

  it("has the shape that it was cut to, and is as wide as that lets it", async () => {
    await fc.assert(
      fc.property(photo, sides, shape, (frame, before, aspect) => {
        const ratio = ratioOf(aspect, frame)!;
        const cut = fitRatio(before, ratio);
        expect(isWidest(cut, ratio)).toBe(true);
        // Two shapes can be the same one, as 3:2 is for most photos.
        const said = ratioOf(aspectOf(cut, frame), frame) ?? 1;
        expect(said / ratio).toBeCloseTo(1, 1);
      }),
    );
  });

  it("is a whole photo only when nothing is cut off", async () => {
    await fc.assert(
      fc.property(sides, (cut) => {
        const most = Math.max(cut.left, cut.top, cut.right, cut.bottom);
        fc.pre(most > 0.01 || most === 0);
        expect(isWidest(cut, null)).toBe(most === 0);
      }),
    );
    expect(isWidest(uncropped, null)).toBe(true);
  });
});
