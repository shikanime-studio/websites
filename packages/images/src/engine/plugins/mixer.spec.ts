import type { CurveControl } from "../plugin";
import * as fc from "fast-check";
import { d, std } from "typegpu";
import { describe, expect, it } from "vitest";
import { hueColor, hueOf, luma } from "../color-math";
import { anyColor, anyLevel, applyPlugin } from "../plugin-fixture";
import { controlCurveAt } from "./curve";
import { mixer } from "./mixer";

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

const settings = fc.record(
  Object.fromEntries(Object.keys(mixer.params).map((key) => [key, unit])),
);

describe("mixer", () => {
  it("leaves grays alone, whatever is set", async () => {
    await fc.assert(
      fc.property(anyLevel, settings, (level, params) => {
        const gray: Rgb = [level, level, level];
        closeTo(applyPlugin(mixer, params, gray), gray);
      }),
    );
  });

  it("changes a color by the sliders of its own range only", async () => {
    await fc.assert(
      fc.property(range, settings, (name, params) => {
        const color = colorOf(Centers[name]);
        const own = Object.fromEntries(
          Object.entries(params).filter(([key]) => key.startsWith(name)),
        );
        closeTo(
          applyPlugin(mixer, params, color),
          applyPlugin(mixer, own, color),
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
          applyPlugin(mixer, params, color),
          color.map((v) => tone + (v - tone) * (1 + saturation)) as Rgb,
        );
      }),
    );
  });

  it("does to a hue what its curve shows", async () => {
    const control = mixer.controls!.find(
      ({ group }) => group === "Saturation",
    ) as CurveControl;
    await fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.array(unit, { minLength: 8, maxLength: 8 }),
        (hue, values) => {
          const params = Object.fromEntries(
            control.points.map(({ param }, i) => [param, values[i]!]),
          );
          const color = colorOf(hue);
          const tone = lumaOf(color);
          const share = 1 + controlCurveAt(control, values, hue);
          applyPlugin(mixer, params, color).forEach((value, i) => {
            expect(value).toBeCloseTo(tone + (color[i]! - tone) * share, 3);
          });
        },
      ),
    );
  });

  it("keeps the brightness unless asked to change it", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        const kept = Object.fromEntries(
          Object.entries(params).filter(([key]) => !key.endsWith("Brightness")),
        );
        expect(lumaOf(applyPlugin(mixer, kept, color))).toBeCloseTo(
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
        const [r, g, b] = applyPlugin(mixer, params, color);
        const away = hueOf(d.vec3f(r, g, b)) - Centers[name];
        const moved = ((away + 1.5) % 1) - 0.5;
        expect(isForward ? moved : -moved).toBeGreaterThan(0);
      }),
    );
  });
});
