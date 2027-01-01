import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { guessBlend } from "./guess-blend";
import { picturePolicy } from "./picture-policy";

const { dark, bright, clear } = picturePolicy;
const Side = 20;

/** Grays that stay on one side of the brightnesses that decide. */
const grays = (min: number, max: number) =>
  fc.array(
    fc.integer({ min: Math.ceil(min * 255), max: Math.floor(max * 255) }),
    { minLength: Side ** 2, maxLength: Side ** 2 },
  );

const guessed = (lights: readonly number[], solid: (at: number) => number) =>
  guessBlend(
    lights.flatMap((light, at) => [light, light, light, solid(at)]),
    picturePolicy,
  );

describe("guessBlend", () => {
  it.each([
    ["lighten", 0, dark - 0.01],
    ["texture", dark + 0.01, bright - 0.01],
    ["darken", bright + 0.01, 1],
  ] as const)("goes by how bright it is: %s", async (blend, min, max) => {
    await fc.assert(
      fc.property(grays(min, max), (lights) => {
        expect(guessed(lights, () => 255)).toBe(blend);
      }),
    );
  });

  it("covers with what has a hole, however bright it is", async () => {
    const holes = fc.integer({ min: 0, max: Side ** 2 });
    await fc.assert(
      fc.property(grays(0, 1), holes, (lights, count) => {
        const blend = guessed(lights, (at) => (at < count ? 0 : 255));
        expect(blend === "cover").toBe(count > clear * Side ** 2);
      }),
    );
  });
});
