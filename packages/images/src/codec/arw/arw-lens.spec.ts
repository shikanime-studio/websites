import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { curveValue, DamagedLens, NoLens } from "../sensor/lens-profile";
import { ArwTag } from "./arw";
import { readArwLens } from "./arw-lens";

const none: ReadonlySet<number> = new Set();
const numbers = (length: number, min: number, max: number) =>
  fc.array(fc.integer({ min, max }), { minLength: length, maxLength: length });

/** As cameras write them: 11 or 16 numbers for each curve. */
const recorded = fc.constantFrom(11, 16).chain((length) =>
  fc.record({
    length: fc.constant(length),
    distortion: numbers(length, -4000, 4000),
    fringe: numbers(length * 2, -20_000, 20_000),
    // From the middle on, it gets darker.
    light: numbers(length, 0, 12_000).map((list) => list.sort((a, b) => a - b)),
  }),
);
type Recorded = typeof recorded extends fc.Arbitrary<infer A> ? A : never;

const tagsOf = ({ distortion, fringe, light }: Recorded) =>
  new Map([
    [ArwTag.distortion as number, [distortion.length, ...distortion]],
    [ArwTag.fringe, [fringe.length, ...fringe]],
    [ArwTag.light, [light.length, ...light]],
  ]);

describe("readArwLens", () => {
  it("reads every number where the camera put it", async () => {
    await fc.assert(
      fc.property(recorded, (camera) => {
        // Zeros alone are how a camera says nothing.
        fc.pre([...camera.distortion, ...camera.light].some(Boolean));
        const tags = tagsOf(camera);
        const { lens } = readArwLens({ tags, damaged: none });
        const { length } = camera;
        for (let i = 0; i < length; i++) {
          const at = (i + 0.5) / (length - 1);
          expect(curveValue(lens!.distortion, at)).toBeCloseTo(
            camera.distortion[i]! / 16384,
          );
          expect(curveValue(lens!.red, at)).toBeCloseTo(
            camera.fringe[i]! / 2 ** 21,
            8,
          );
          expect(curveValue(lens!.blue, at)).toBeCloseTo(
            camera.fringe[length + i]! / 2 ** 21,
            8,
          );
        }
        // More of it means less light, and none of it means all light.
        const light = lens!.light.map(([, value]) => value);
        expect(light).toEqual([...light].sort((a, b) => b - a));
        expect(light[0]).toBe(1);
      }),
    );
  });

  it("goes by all of it or by none", async () => {
    const tag = fc.constantFrom(
      ...[ArwTag.distortion, ArwTag.fringe, ArwTag.light],
    );
    const damage = fc.constantFrom("missing", "short", "wild", "outside");
    await fc.assert(
      fc.property(recorded, tag, damage, (camera, changed, kind) => {
        fc.pre([...camera.distortion, ...camera.light].every(Boolean));
        const tags = tagsOf(camera);
        const list = tags.get(changed)!;
        if (kind === "short") list.pop();
        else if (kind === "wild") list.fill(32_767, 1);
        else tags.delete(changed);
        const damaged = kind === "outside" ? new Set([changed]) : none;
        expect(readArwLens({ tags, damaged })).toEqual(DamagedLens);
      }),
    );
  });

  it("knows a lens that says nothing of itself", () => {
    const zeros = new Map([[ArwTag.light, [0, 0, 0]]]);
    for (const tags of [new Map<number, number[]>(), zeros]) {
      expect(readArwLens({ tags, damaged: none })).toEqual(NoLens);
    }
  });
});
