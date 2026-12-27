import type { ParamSpec } from "../plugin";
import { d, std } from "typegpu";
import { defineColorPlugin } from "../plugin";

/** What a curve bends: all colors together, or one of the primaries. */
export const CurveChannels = ["all", "red", "green", "blue"] as const;

/** The points of a curve, at even distances from black to white. */
export const CurveKnots = [
  "Blacks",
  "Shadows",
  "Midtones",
  "Highlights",
  "Whites",
] as const;

/** A slope between two that never overshoots; flat where they disagree. */
const between = (before: number, after: number): number => {
  "use gpu";
  if (before * after <= 0) {
    return 0;
  }
  return (2 * before * after) / (before + after);
};

/**
 * A smooth curve through five heights, at 0, 1/4, 1/2, 3/4 and 1. It stays
 * between neighbouring points, so it only turns where a point says so. Past the
 * ends it goes on at the slope of a straight line.
 */
export const curveAt = (first: d.v4f, last: number, x: number): number => {
  "use gpu";
  const inside = std.saturate(x);
  const along = inside * 4;
  const index = d.i32(std.min(std.floor(along), 3));
  const rises = d.vec4f(
    first.y - first.x,
    first.z - first.y,
    first.w - first.z,
    last - first.w,
  );
  const rise = rises[index]!;
  const slopeIn = between(rises[std.max(index - 1, 0)]!, rise);
  const slopeOut = between(rise, rises[std.min(index + 1, 3)]!);
  const t = along - d.f32(index);
  const bent =
    first[index]! +
    rise * (3 - 2 * t) * t * t +
    slopeIn * (1 - t) * (1 - t) * t -
    slopeOut * (1 - t) * t * t;
  return bent + x - inside;
};

/** `curveAt` outside a shader, such as to plot it. */
export function curveThrough(heights: readonly number[], x: number): number {
  const [a = 0, b = 0, c = 0, e = 0, last = 0] = heights;
  return curveAt(d.vec4f(a, b, c, e), last, x);
}

/** The same curve, given how far each point is from the straight line. */
const bend = (
  x: number,
  blacks: number,
  shadows: number,
  midtones: number,
  highlights: number,
  whites: number,
): number => {
  "use gpu";
  const line = d.vec4f(0, 0.25, 0.5, 0.75);
  const heights = std.saturate(
    line.add(d.vec4f(blacks, shadows, midtones, highlights)),
  );
  return curveAt(heights, std.saturate(1 + whites), x);
};

type CurveParam = `${(typeof CurveChannels)[number]}${(typeof CurveKnots)[number]}`;

const params = Object.fromEntries(
  CurveChannels.flatMap((channel) =>
    CurveKnots.map((knot) => {
      const group = channel[0]!.toUpperCase() + channel.slice(1);
      const name = channel === "all" ? "Curve" : `${group} curve`;
      return [
        `${channel}${knot}`,
        {
          ...{ label: `${name} ${knot.toLowerCase()}`, group },
          ...{ default: 0, min: -0.5, max: 0.5, step: 0.01 },
        },
      ];
    }),
  ),
) as Record<CurveParam, ParamSpec>;

/** Tone curves: five points for all colors, and five for each primary. */
export const curve = defineColorPlugin({
  id: "curve",
  label: "Curve",
  icon: "spline",
  params,
  apply: (color, p) => {
    "use gpu";
    const all = d.vec3f(
      bend(color.x, p.allBlacks, p.allShadows, p.allMidtones, p.allHighlights, p.allWhites),
      bend(color.y, p.allBlacks, p.allShadows, p.allMidtones, p.allHighlights, p.allWhites),
      bend(color.z, p.allBlacks, p.allShadows, p.allMidtones, p.allHighlights, p.allWhites),
    );
    return d.vec3f(
      bend(all.x, p.redBlacks, p.redShadows, p.redMidtones, p.redHighlights, p.redWhites),
      bend(all.y, p.greenBlacks, p.greenShadows, p.greenMidtones, p.greenHighlights, p.greenWhites),
      bend(all.z, p.blueBlacks, p.blueShadows, p.blueMidtones, p.blueHighlights, p.blueWhites),
    );
  },
});
