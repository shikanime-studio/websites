import type { Ground, Track } from "../tracks";
import { d, std } from "typegpu";
import { hueOf, hueRgb, luma, rotateHue } from "../color-math";
import { defineColorPlugin, paramTable } from "../plugin";
import {
  Gray,
  hueTrack,
  mixRgb,
  purityTrack,
  shadeRgb,
  shadeTrack,
} from "../tracks";

const Ranges = [
  "red",
  "orange",
  "yellow",
  "green",
  "aqua",
  "blue",
  "purple",
  "magenta",
] as const;
/** Where on the wheel each of them is. */
const Centers = [0, 1 / 12, 1 / 6, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 5 / 6] as const;
const Properties = ["Hue", "Saturation", "Brightness"] as const;

/** What the sliders of a range do to its color. */
const trackOf: Record<(typeof Properties)[number], (hue: number) => Track> = {
  // As far as the shader turns it.
  Hue: (hue) => hueTrack(hue - 1 / 12, hue + 1 / 12),
  Saturation: purityTrack,
  Brightness: (hue) => shadeTrack(hueRgb(hue)),
};

const Grounds: Record<(typeof Properties)[number], Ground> = {
  Hue: (x, y) => hueRgb(x + (y * 2 - 1) / 12),
  Saturation: (x, y) => mixRgb(Gray, hueRgb(x), y),
  Brightness: (x, y) => shadeRgb(hueRgb(x), y),
};

const params = paramTable(
  Properties.flatMap((property) =>
    Ranges.map(
      (range, i) =>
        [
          `${range}${property}`,
          {
            label: `${range[0]!.toUpperCase()}${range.slice(1)} ${property.toLowerCase()}`,
            group: property,
            ...{ default: 0, min: -1, max: 1, step: 0.01 },
            track: () => trackOf[property](Centers[i]!),
          },
        ] as const,
    ),
  ),
);

/** 1 at `center`, down to 0 at the ranges next to it. */
const near = (
  hue: number,
  previous: number,
  center: number,
  next: number,
): number => {
  "use gpu";
  const rising = (hue - previous) / (center - previous);
  const falling = (next - hue) / (next - center);
  return std.saturate(std.min(rising, falling));
};

/** Changes colors by the range their hue is in. */
export const mixer = defineColorPlugin({
  id: "mixer",
  label: "Color mixer",
  icon: "swatch-book",
  apart: true,
  workspace: "color",
  controls: Properties.map((property) => ({
    ...{ kind: "curve", label: `Hue vs ${property}`, group: property },
    ...{ axis: "hue", from: "level", through: "linear" },
    ground: Grounds[property],
    points: Ranges.map((range, i) => ({
      param: `${range}${property}`,
      at: Centers[i]!,
    })),
  })),
  params,
  apply: (color, p) => {
    "use gpu";
    const hue = hueOf(color);
    // Shares of the ranges around a hue, which add up to 1. Red is at both
    // ends of the wheel.
    const change = d
      .vec3f(p.redHue, p.redSaturation, p.redBrightness)
      .mul(near(hue, -1 / 6, 0, 1 / 12) + near(hue, 5 / 6, 1, 13 / 12))
      .add(
        d
          .vec3f(p.orangeHue, p.orangeSaturation, p.orangeBrightness)
          .mul(near(hue, 0, 1 / 12, 1 / 6)),
      )
      .add(
        d
          .vec3f(p.yellowHue, p.yellowSaturation, p.yellowBrightness)
          .mul(near(hue, 1 / 12, 1 / 6, 1 / 3)),
      )
      .add(
        d
          .vec3f(p.greenHue, p.greenSaturation, p.greenBrightness)
          .mul(near(hue, 1 / 6, 1 / 3, 1 / 2)),
      )
      .add(
        d
          .vec3f(p.aquaHue, p.aquaSaturation, p.aquaBrightness)
          .mul(near(hue, 1 / 3, 1 / 2, 2 / 3)),
      )
      .add(
        d
          .vec3f(p.blueHue, p.blueSaturation, p.blueBrightness)
          .mul(near(hue, 1 / 2, 2 / 3, 3 / 4)),
      )
      .add(
        d
          .vec3f(p.purpleHue, p.purpleSaturation, p.purpleBrightness)
          .mul(near(hue, 2 / 3, 3 / 4, 5 / 6)),
      )
      .add(
        d
          .vec3f(p.magentaHue, p.magentaSaturation, p.magentaBrightness)
          .mul(near(hue, 3 / 4, 5 / 6, 1)),
      );

    // The hue of something almost gray is mostly noise.
    const top = std.max(color.x, color.y, color.z);
    const chroma = top - std.min(color.x, color.y, color.z);
    const amount = change.mul(std.smoothstep(0, 0.1, chroma));

    const tone = luma(color);
    const turned = rotateHue(color, amount.x / 12);
    const even = turned.add(tone - luma(turned));
    return std.mix(d.vec3f(tone), even, 1 + amount.y).mul(1 + amount.z * 0.5);
  },
});
