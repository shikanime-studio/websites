import type { Rgb } from "../color-math";
import type { CurveControl } from "../plugin";
import type { Ground } from "../tracks";
import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineColorPlugin, paramTable } from "../plugin";
import { Gray, mixRgb, shadeRgb, toneTrack, vividTrack } from "../tracks";
import { CurveKnots } from "./curve";
import {
  freePoints,
  LevelSteps,
  LevelTable,
  levelTable,
  movablePoints,
} from "./level-curve";

/** The points of a curve over how strong a color is, from gray to pure. */
const Strengths = ["Grays", "Muted", "Medium", "Strong", "Pure"] as const;

/** One color for all hues, that of the line under these plots. */
const Vivid: Rgb = [1, 0.3, 0];

const Grounds = {
  byLight: (x, y) => mixRgb([x, x, x], shadeRgb(Vivid, x), y),
  // As far as the shader takes it: from none of it to twice as much.
  byStrength: (x, y) => mixRgb(Gray, Vivid, Math.min(1, x * y * 2)),
  light: (x, y) => shadeRgb(mixRgb(Gray, Vivid, x), y),
} satisfies Record<string, Ground>;

/** What each curve goes by, what it changes, and its five points. */
const Curves = [
  {
    id: "byLight",
    group: "Lum vs Sat",
    axis: "tone",
    knots: CurveKnots,
    changes: "saturation",
  },
  {
    id: "byStrength",
    group: "Sat vs Sat",
    axis: "saturation",
    knots: Strengths,
    changes: "saturation",
  },
  {
    id: "light",
    group: "Sat vs Lum",
    axis: "saturation",
    knots: Strengths,
    changes: "brightness",
  },
] as const;

const Free = Curves.map(({ id, group }) => freePoints(id, group, group));

const Movable = Curves.map(({ id, group, knots, changes }) =>
  movablePoints(
    knots.map((knot, at) => ({
      ...{ param: `${id}${knot}`, at: at / 4 },
      ...{ label: `${knot} ${changes}`, group },
    })),
  ),
);

const params = paramTable<string>([
  ...Curves.flatMap(({ id, group, knots, changes }) =>
    knots.map(
      (knot) =>
        [
          `${id}${knot}`,
          {
            ...{ label: `${knot} ${changes}`, group },
            ...{ default: 0, min: -1, max: 1, step: 0.01 },
            track: () =>
              changes === "saturation" ? vividTrack() : toneTrack(0, 1),
          },
        ] as const,
    ),
  ),
  ...[...Movable, ...Free].flatMap(({ params: places }) => places),
]);

const controls = Curves.map(({ id, group, axis }, i): CurveControl => ({
  ...{ kind: "curve", label: group, group, axis },
  ...{ ground: Grounds[id], added: Free[i]!.added },
  points: Movable[i]!.points,
}));

/** Curves for how strong colors are, by how bright or how strong they were. */
export const saturation = defineColorPlugin({
  id: "saturation",
  label: "Saturation curves",
  icon: "chart-spline",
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
    const tone = luma(color);
    const top = std.max(color.x, color.y, color.z);
    const chroma = std.saturate(top - std.min(color.x, color.y, color.z));
    const byTone = std.saturate(tone) * LevelSteps;
    const toneIndex = d.i32(std.min(std.floor(byTone), LevelSteps - 1));
    const byLight = std.mix(
      p.levels[toneIndex]!.x,
      p.levels[toneIndex + 1]!.x,
      byTone - d.f32(toneIndex),
    );
    const byChroma = chroma * LevelSteps;
    const index = d.i32(std.min(std.floor(byChroma), LevelSteps - 1));
    const by = std.mix(
      p.levels[index]!,
      p.levels[index + 1]!,
      byChroma - d.f32(index),
    );
    return std
      .mix(d.vec3f(tone), color, (1 + byLight) * (1 + by.y))
      .mul(1 + by.z * 0.5);
  },
});
