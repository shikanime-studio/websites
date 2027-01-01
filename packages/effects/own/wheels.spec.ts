import { hueOf, luma } from "@shikanime-studio/images/color-math";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import wheels from "./wheels";

const Wheels = ["lift", "gamma", "gain", "offset"] as const;

const level = fc.double({ min: -1, max: 1, noNaN: true });
const wheel = fc.constantFrom(...Wheels);

const closeTo = (a: readonly number[], b: readonly number[], digits = 4) =>
  a.forEach((value, i) => expect(value).toBeCloseTo(b[i]!, digits));

describe("wheels", () => {
  it("leaves white alone with lift, black with gain, and both with gamma", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, level, (hue, amount, by) => {
        const set = (name: string) => ({
          ...{ [`${name}Hue`]: hue, [`${name}Amount`]: amount },
          [`${name}Level`]: by,
        });
        const [black, white] = [
          [0, 0, 0],
          [1, 1, 1],
        ] as const;
        closeTo(applyColor(wheels, set("lift"), white), white);
        closeTo(applyColor(wheels, set("gain"), black), black);
        closeTo(applyColor(wheels, set("gamma"), black), black);
        closeTo(applyColor(wheels, set("gamma"), white), white);
      }),
    );
  });

  it("moves all colors alike with offset", async () => {
    await fc.assert(
      fc.property(
        anyColor,
        anyColor,
        anyLevel,
        anyLevel,
        level,
        (a, b, hue, amount, by) => {
          const params = {
            offsetHue: hue,
            offsetAmount: amount,
            offsetLevel: by,
          };
          const moved = (color: typeof a) =>
            applyColor(wheels, params, color).map((v, i) => v - color[i]!);
          closeTo(moved(a), moved(b));
        },
      ),
    );
  });

  it("is brighter the higher a level, and never turns the tones around", async () => {
    const tone = fc.double({ min: 0.05, max: 0.95, noNaN: true });
    await fc.assert(
      fc.property(wheel, tone, tone, level, level, (name, x, y, one, other) => {
        const at = (by: number, t: number) =>
          applyColor(wheels, { [`${name}Level`]: by }, [t, t, t])[0];
        const [low, high] = [Math.min(one, other), Math.max(one, other)];
        expect(at(high, x)).toBeGreaterThanOrEqual(at(low, x) - 1e-5);
        const [dark, light] = [Math.min(x, y), Math.max(x, y)];
        expect(at(one, light)).toBeGreaterThanOrEqual(at(one, dark) - 1e-5);
      }),
    );
  });

  it("pulls a gray towards the hue of the wheel", async () => {
    const amount = fc.double({ min: 0.2, max: 1, noNaN: true });
    await fc.assert(
      fc.property(wheel, anyLevel, amount, (name, hue, by) => {
        const params = { [`${name}Hue`]: hue, [`${name}Amount`]: by };
        const color = applyColor(wheels, params, [0.5, 0.5, 0.5]);
        const away = Math.abs(hueOf(d.vec3f(...color)) - hue);
        // A power bends the channels apart a little, but not to another hue.
        expect(Math.min(away, 1 - away)).toBeLessThan(0.03);
        expect(Math.abs(luma(d.vec3f(...color)) - 0.5)).toBeLessThan(0.05);
      }),
    );
  });
});
