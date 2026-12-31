import type { Color } from "../../testings/kernel";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import {
  blurPeople,
  facing,
  gatherPeople,
  inLight,
  lightFrom,
  shineLamp,
} from "./relight";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const between = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const vec = (color: Color) => d.vec3f(...color);
const anyPlace = fc.tuple(between(-2, 2), between(-2, 2), between(-1, 2));
const anySlope = fc.tuple(between(-3, 3), between(-3, 3));
const anyReach = between(0.1, 2);

describe("inLight", () => {
  it("leaves a photo as it is in the light that was there", async () => {
    await fc.assert(
      fc.property(anyColor, (color) => {
        const now = inLight(vec(color), d.vec3f(1));
        color.forEach((value, i) => {
          expect(now[i]!).toBeCloseTo(Math.max(value, 0), 4);
        });
      }),
    );
  });

  it("is brighter in more light, and stays black without any", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, between(0, 6), between(0, 6)],
        (color, a, b) => {
          const [less, more] = [Math.min(a, b), Math.max(a, b)];
          const dim = inLight(vec(color), d.vec3f(less));
          const lit = inLight(vec(color), d.vec3f(more));
          const none = inLight(vec(color), d.vec3f(0));
          color.forEach((_, i) => {
            expect(lit[i]!).toBeGreaterThan(dim[i]! - 1e-4);
            expect(none[i]!).toBeCloseTo(0, 4);
          });
        },
      ),
    );
  });
});

describe("lightFrom", () => {
  it("is most where someone faces the lamp, and never more than all", async () => {
    await fc.assert(
      fc.property(
        ...[anyPlace, anySlope, anyReach],
        ([x, y, z], [across, down], reach) => {
          const lamp = d.vec3f(x, y, z);
          const far = Math.hypot(x, y, z);
          // A lamp in the very point that it lights has no side to face.
          fc.pre(far > 0.001);
          const lit = lightFrom(lamp, facing(d.vec2f(across, down)), reach);
          const straight = lightFrom(lamp, lamp.div(far), reach);
          expect(lit).toBeGreaterThanOrEqual(0);
          expect(lit).toBeLessThan(straight + 1e-4);
          expect(straight).toBeLessThanOrEqual(1);
        },
      ),
    );
  });

  it("doesn't get from behind to who faces the camera", async () => {
    await fc.assert(
      fc.property(
        ...[between(-2, 2), between(-2, 2), fraction, anyReach],
        (x, y, behind, reach) => {
          const lamp = d.vec3f(x, y, -behind);
          expect(lightFrom(lamp, facing(d.vec2f(0)), reach)).toBeCloseTo(0, 6);
        },
      ),
    );
  });

  it("falls on the side of someone that is turned to the lamp", async () => {
    await fc.assert(
      fc.property(
        ...[between(0.1, 2), between(-1, 0), between(0.5, 3), anyReach],
        (away, front, slope, reach) => {
          const lamp = d.vec3f(away, 0, front);
          // A map of people falls to the outside: on the right, to the right.
          const near = lightFrom(lamp, facing(d.vec2f(-slope, 0)), reach);
          const other = lightFrom(lamp, facing(d.vec2f(slope, 0)), reach);
          expect(near).toBeGreaterThanOrEqual(other);
          expect(other).toBeCloseTo(0, 6);
        },
      ),
    );
  });
});

describe("the shaders", () => {
  it.each([gatherPeople, blurPeople, shineLamp])("compile", (shader) => {
    expect(tgpu.resolve([shader])).toContain("@fragment");
  });
});
