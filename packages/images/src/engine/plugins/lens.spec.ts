import type { LensPlugin } from "../plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { paramValues } from "../plugin";
import { lens } from "./lens";

const { params, lens: modelOf } = lens as LensPlugin;
const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const settings = fc.record(
  Object.fromEntries(
    Object.entries(params).map(([key, { min, max }]) => [
      key,
      within(min, max),
    ]),
  ),
);
const known = {
  distortion: [
    [0, 0],
    [1, -0.08],
  ],
  red: [[0, 0.001]],
  blue: [[0, -0.001]],
  light: [
    [0, 1],
    [1, 0.6],
  ],
} as const;
const profile = fc.constantFrom(undefined, known);
const distance = within(0, 1);

describe("lens", () => {
  it("does what the camera says by default, and nothing if it does not", async () => {
    const byDefault = paramValues(lens, {});
    await fc.assert(
      fc.property(distance, (at) => {
        const told = modelOf(known, byDefault);
        expect(told.distortion(at)).toBeCloseTo(-0.08 * at);
        expect(told.red(at)).toBeCloseTo(0.001);
        expect(told.blue(at)).toBeCloseTo(-0.001);
        expect(told.light(at)).toBeCloseTo(1 - 0.4 * at);
        const untold = modelOf(undefined, byDefault);
        expect(untold.distortion(at)).toBeCloseTo(0);
        expect(untold.red(at)).toBe(0);
        expect(untold.light(at)).toBe(1);
      }),
    );
  });

  it("leaves some light everywhere, and the middle alone", async () => {
    await fc.assert(
      fc.property(profile, settings, distance, (camera, values, at) => {
        const model = modelOf(camera, values);
        expect(model.light(at)).toBeGreaterThan(0.2);
        expect(model.light(at)).toBeLessThan(3);
        expect(model.distortion(0)).toBeCloseTo(0);
        expect(model.light(0)).toBeCloseTo(1);
      }),
    );
  });

  it("takes places further out further still, so none shows twice", async () => {
    await fc.assert(
      fc.property(profile, settings, distance, (camera, values, at) => {
        const { distortion } = modelOf(camera, values);
        const landed = (from: number) => from * (1 + distortion(from));
        expect(landed(at + 0.01)).toBeGreaterThan(landed(at));
      }),
    );
  });
});
