import { hueColor, hueOf, luma } from "@shikanime-studio/images/color-math";
import {
  curvesAsControls,
  curvesAsParams,
} from "@shikanime-studio/images/effect-curves";
import { levelCurveOf, LevelSteps } from "@shikanime-studio/images/level-curve";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import { Record } from "effect";
import * as fc from "fast-check";
import { d, std } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import mixer from "./mixer";

const Centers = {
  ...{ red: 0, orange: 1 / 12, yellow: 1 / 6, green: 1 / 3 },
  ...{ aqua: 1 / 2, blue: 2 / 3, purple: 3 / 4, magenta: 5 / 6 },
};
type Range = keyof typeof Centers;
const ranges = Object.keys(Centers) as Range[];
const range = fc.constantFrom(...ranges);
const unit = fc.double({ min: -1, max: 1, noNaN: true });

type Rgb = [number, number, number];
const lumaOf = (rgb: Rgb) => luma(d.vec3f(...rgb));
/** A strong color of a hue. */
const colorOf = (hue: number) =>
  [...std.mix(d.vec3f(0.5), hueColor(hue), 0.6)] as Rgb;

const closeTo = (a: Rgb, b: Rgb) =>
  a.forEach((value, i) => expect(value).toBeCloseTo(b[i]!, 4));

const curves = mixer.curves ?? {};
const settings = fc.record(
  Object.fromEntries(
    Object.keys({ ...mixer.sliders, ...curvesAsParams(curves) }).map((key) => [
      key,
      unit,
    ]),
  ),
);
/** All sliders in their middle, and no points placed. */
const unplaced = Record.map(
  { ...mixer.sliders, ...curvesAsParams(curves) },
  ({ default: initial }) => initial,
);
/** Without any points of one's own. */
const slid = fc.record(
  Object.fromEntries(Object.keys(mixer.sliders).map((key) => [key, unit])),
);

describe("mixer", () => {
  it("leaves grays alone, whatever is set", async () => {
    await fc.assert(
      fc.property(anyLevel, settings, (level, params) => {
        const gray: Rgb = [level, level, level];
        closeTo(applyColor(mixer, params, gray), gray);
      }),
    );
  });

  it("changes a color by the sliders of its own range only", async () => {
    await fc.assert(
      fc.property(range, slid, (name, params) => {
        const color = colorOf(Centers[name]);
        const own = Object.fromEntries(
          Object.entries(params).filter(([key]) => key.startsWith(name)),
        );
        closeTo(
          applyColor(mixer, params, color),
          applyColor(mixer, own, color),
        );
      }),
    );
  });

  it("treats every color alike when all ranges are set alike", async () => {
    const hue = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(hue, unit, (turns, saturation) => {
        const params = Object.fromEntries(
          ranges.map((name) => [`${name}Saturation`, saturation]),
        );
        const color = colorOf(turns);
        const tone = lumaOf(color);
        closeTo(
          applyColor(mixer, params, color),
          color.map((v) => tone + (v - tone) * (1 + saturation)) as Rgb,
        );
      }),
    );
  });

  it("does to a hue what its curve shows", async () => {
    const control = curvesAsControls(curves).find(
      ({ group }) => group === "Saturation",
    );
    await fc.assert(
      fc.property(anyLevel, settings, (hue, all) => {
        const params = Object.fromEntries(
          Object.entries(all).filter(([key]) => /saturation/i.test(key)),
        );
        const color = colorOf(hue);
        if (!control) throw new Error("There is no curve");
        const at = levelCurveOf(control, { ...unplaced, ...params });
        // Between two entries of its table, the shader takes a straight line.
        const near = [-1, 0, 1].map((step) =>
          at((hue + step / LevelSteps + 1) % 1),
        );
        const strength = (rgb: Rgb) => Math.max(...rgb) - Math.min(...rgb);
        const share =
          strength(applyColor(mixer, params, color)) / strength(color);
        expect(share).toBeGreaterThan(1 + Math.min(...near) - 0.02);
        expect(share).toBeLessThan(1 + Math.max(...near) + 0.02);
      }),
    );
  });

  it("keeps the brightness unless asked to change it", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        const kept = Object.fromEntries(
          Object.entries(params).filter(([key]) => !/brightness/i.test(key)),
        );
        expect(lumaOf(applyColor(mixer, kept, color))).toBeCloseTo(
          lumaOf(color),
          4,
        );
      }),
    );
  });

  it("turns a hue towards the next range, or the one before", async () => {
    const more = fc.double({ min: 0.1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(range, more, fc.boolean(), (name, by, isForward) => {
        const color = colorOf(Centers[name]);
        const params = { [`${name}Hue`]: isForward ? by : -by };
        const [r, g, b] = applyColor(mixer, params, color);
        const away = hueOf(d.vec3f(r, g, b)) - Centers[name];
        const moved = ((away + 1.5) % 1) - 0.5;
        expect(isForward ? moved : -moved).toBeGreaterThan(0);
      }),
    );
  });
});
