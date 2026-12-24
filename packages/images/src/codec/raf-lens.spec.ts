import type { LensCurve } from "./raf-lens";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { curveValue, LensTag, readLens } from "./raf-lens";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

/** Distances as cameras write them: rising, from the middle or not. */
const distances = fc
  .uniqueArray(fc.integer({ min: 1, max: 12 }), { minLength: 2, maxLength: 12 })
  .map((list) => list.sort((a, b) => a - b).map((at) => at / 11));

const recorded = distances.chain((at) => {
  const values = (min: number, max: number) =>
    fc.array(within(min, max), { minLength: at.length, maxLength: at.length });
  return fc.record({
    at: fc.constant(at),
    distortion: values(-20, 20),
    red: values(-0.01, 0.01),
    blue: values(-0.01, 0.01),
    light: values(20, 100),
    /** Newer cameras end the list of fringes with one more number. */
    end: fc.constantFrom([], [267]),
  });
});
const Unit = 267;

type Recorded = typeof recorded extends fc.Arbitrary<infer A> ? A : never;

const entriesOf = ({ at, ...rest }: Recorded) =>
  new Map([
    [LensTag.distortion, [Unit, ...at, ...rest.distortion]],
    [LensTag.fringe, [Unit, ...at, ...rest.red, ...rest.blue, ...rest.end]],
    [LensTag.light, [Unit, ...at, ...rest.light]],
  ]);

describe("readLens", () => {
  it("reads every number where the camera put it", async () => {
    await fc.assert(
      fc.property(recorded, (lens) => {
        const profile = readLens(entriesOf(lens))!;
        lens.at.forEach((at, i) => {
          const value = (curve: LensCurve) => curveValue(curve, at);
          expect(value(profile.distortion)).toBeCloseTo(
            lens.distortion[i]! / 100,
          );
          expect(value(profile.red)).toBeCloseTo(lens.red[i]!);
          expect(value(profile.blue)).toBeCloseTo(lens.blue[i]!);
          expect(value(profile.light)).toBeCloseTo(lens.light[i]! / 100);
        });
        expect(curveValue(profile.distortion, 0)).toBe(0);
        expect(curveValue(profile.light, 0)).toBe(1);
      }),
    );
  });

  it("goes by all of it or by none", async () => {
    const damage = fc.constantFrom(Number.NaN, Infinity, 1e6, -1e6);
    await fc.assert(
      fc.property(
        ...[recorded, fc.constantFrom(...Object.values(LensTag))],
        ...[fc.nat(), damage, fc.boolean()],
        (lens, tag, index, value, isMissing) => {
          const entries = entriesOf(lens);
          const numbers = entries.get(tag)!;
          // Past the first number, and before the one that is not used.
          const count = lens.at.length * (tag === LensTag.fringe ? 3 : 2);
          numbers[1 + (index % count)] = value;
          if (isMissing) entries.delete(tag);
          expect(readLens(entries)).toBeUndefined();
        },
      ),
    );
    expect(readLens(new Map())).toBeUndefined();
  });
});

describe("curveValue", () => {
  it("stays between the values around a distance", async () => {
    await fc.assert(
      fc.property(recorded, within(0, 2), ({ at, distortion }, distance) => {
        const curve = at.map((x, i) => [x, distortion[i]!] as const);
        const before = curve.findLast(([x]) => x <= distance) ?? curve[0]!;
        const after = curve.find(([x]) => x >= distance) ?? curve.at(-1)!;
        const [low, high] = [before[1], after[1]].sort((a, b) => a - b);
        const value = curveValue(curve, distance);
        expect(value).toBeGreaterThanOrEqual(low! - 1e-9);
        expect(value).toBeLessThanOrEqual(high! + 1e-9);
      }),
    );
  });
});
