import type { Rgb } from "../color-math";
import type { Ground } from "../tracks";
import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineColorPlugin, paramTable } from "../plugin";
import { Gray, mixRgb, shadeRgb, toneTrack, vividTrack } from "../tracks";
import { curveAt, CurveKnots } from "./curve";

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

const params = paramTable(
  Curves.flatMap(({ id, group, knots, changes }) =>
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
);

/** Curves for how strong colors are, by how bright or how strong they were. */
export const saturation = defineColorPlugin({
  id: "saturation",
  label: "Saturation curves",
  icon: "chart-spline",
  apart: true,
  workspace: "color",
  controls: Curves.map(({ id, group, axis, knots }) => ({
    ...{ kind: "curve", label: group, group, axis },
    ...{ from: "level", through: "smooth" },
    ground: Grounds[id],
    points: knots.map((knot, i) => ({ param: `${id}${knot}`, at: i / 4 })),
  })),
  params,
  apply: (color, p) => {
    "use gpu";
    const tone = luma(color);
    const top = std.max(color.x, color.y, color.z);
    const chroma = std.saturate(top - std.min(color.x, color.y, color.z));
    const byLight = curveAt(
      d.vec4f(
        p.byLightBlacks,
        p.byLightShadows,
        p.byLightMidtones,
        p.byLightHighlights,
      ),
      p.byLightWhites,
      std.saturate(tone),
    );
    const byStrength = curveAt(
      d.vec4f(
        p.byStrengthGrays,
        p.byStrengthMuted,
        p.byStrengthMedium,
        p.byStrengthStrong,
      ),
      p.byStrengthPure,
      chroma,
    );
    const light = curveAt(
      d.vec4f(p.lightGrays, p.lightMuted, p.lightMedium, p.lightStrong),
      p.lightPure,
      chroma,
    );
    return std
      .mix(d.vec3f(tone), color, (1 + byLight) * (1 + byStrength))
      .mul(1 + light * 0.5);
  },
});
