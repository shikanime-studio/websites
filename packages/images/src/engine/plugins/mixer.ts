import type { CurveControl } from "../plugin";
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
import {
  freePoints,
  LevelSteps,
  LevelTable,
  levelTable,
  movablePoints,
} from "./level-curve";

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

const Free = Properties.map((property) =>
  freePoints(property.toLowerCase(), `Hue vs ${property}`, property),
);

const labelOf = (
  range: (typeof Ranges)[number],
  property: (typeof Properties)[number],
) => `${range[0]!.toUpperCase()}${range.slice(1)} ${property.toLowerCase()}`;

const Movable = Properties.map((property) =>
  movablePoints(
    Ranges.map((range, at) => ({
      ...{ param: `${range}${property}`, at: Centers[at]! },
      ...{ label: labelOf(range, property), group: property },
    })),
  ),
);

const params = paramTable<string>([
  ...Properties.flatMap((property) =>
    Ranges.map(
      (range, i) =>
        [
          `${range}${property}`,
          {
            ...{ label: labelOf(range, property), group: property },
            ...{ default: 0, min: -1, max: 1, step: 0.01 },
            track: () => trackOf[property](Centers[i]!),
          },
        ] as const,
    ),
  ),
  ...[...Movable, ...Free].flatMap(({ params: places }) => places),
]);

const controls = Properties.map((property, i): CurveControl => ({
  ...{ kind: "curve", label: `Hue vs ${property}`, group: property },
  ...{ axis: "hue", ground: Grounds[property], added: Free[i]!.added },
  points: Movable[i]!.points,
}));

/** Changes colors by their hue. */
export const mixer = defineColorPlugin({
  id: "mixer",
  label: "Color mixer",
  icon: "swatch-book",
  apart: true,
  workspace: "color",
  controls,
  params,
  prepared: {
    schema: d.struct({ levels: LevelTable }),
    from: (values) => ({ levels: levelTable(controls, values) }),
  },
  apply: (color, p) => {
    "use gpu";
    const along = std.fract(hueOf(color)) * LevelSteps;
    const index = d.i32(std.min(std.floor(along), LevelSteps - 1));
    const change = std.mix(
      p.levels[index]!,
      p.levels[index + 1]!,
      along - d.f32(index),
    );

    // The hue of something almost gray is mostly noise.
    const top = std.max(color.x, color.y, color.z);
    const chroma = top - std.min(color.x, color.y, color.z);
    const amount = change.xyz.mul(std.smoothstep(0, 0.1, chroma));

    const tone = luma(color);
    const turned = rotateHue(color, amount.x / 12);
    const even = turned.add(tone - luma(turned));
    return std.mix(d.vec3f(tone), even, 1 + amount.y).mul(1 + amount.z * 0.5);
  },
});
