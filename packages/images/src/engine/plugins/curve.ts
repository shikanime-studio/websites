import type { PointsControl } from "../plugin";
import type { Ground, Track } from "../tracks";
import type { CurvePoint } from "./curve-points";
import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineColorPlugin, paramTable } from "../plugin";
import { inOrder, withSlopes } from "./curve-points";
import { movablePoints } from "./level-curve";
import { RollOff, rollOff } from "./roll-off";

/**
 * What a curve bends: all colors together, how bright they are, or one of the
 * primaries. Only the one for brightness leaves how colorful they are.
 */
export const CurveChannels = [
  "all",
  "brightness",
  "red",
  "green",
  "blue",
] as const;

/** Whether a curve moves this primary of a gray. */
const moves = (
  channel: (typeof CurveChannels)[number],
  primary: "red" | "green" | "blue",
) => channel === "all" || channel === "brightness" || channel === primary;

/** The points of a curve with sliders, evenly from black to white at first. */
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

/** Five points, from left to right: four of them, and the last. */
const Slid = d.struct({
  places: d.vec4f,
  heights: d.vec4f,
  lastPlace: d.f32,
  lastHeight: d.f32,
  /** Where the last one is that is there: those past it only fill up. */
  end: d.f32,
});
type SlidValue = d.Infer<typeof Slid>;

/**
 * A smooth curve through five points. It stays between neighbouring points, so
 * it only turns where a point says so. Past the ends it goes on at the slope of
 * a straight line.
 */
const curveAt = (points: SlidValue, x: number): number => {
  "use gpu";
  const places = points.places;
  const heights = points.heights;
  const inside = std.clamp(x, places.x, points.end);
  let index = 0;
  if (inside >= places.y) index = 1;
  if (inside >= places.z) index = 2;
  if (inside >= places.w) index = 3;
  const widths = d.vec4f(
    places.y - places.x,
    places.z - places.y,
    places.w - places.z,
    points.lastPlace - places.w,
  );
  const rises = d
    .vec4f(
      heights.y - heights.x,
      heights.z - heights.y,
      heights.w - heights.z,
      points.lastHeight - heights.w,
    )
    .div(widths);
  const rise = rises[index]!;
  const width = widths[index]!;
  const slopeIn = between(rises[std.max(index - 1, 0)]!, rise);
  const slopeOut = between(rise, rises[std.min(index + 1, 3)]!);
  const t = (inside - places[index]!) / width;
  const bent =
    rise * (3 - 2 * t) * t * t +
    slopeIn * (1 - t) * (1 - t) * t -
    slopeOut * (1 - t) * t * t;
  return heights[index]! + bent * width + x - inside;
};

/**
 * Five points for the shader out of those that are there. The others go on past
 * the last one as the curve does, and are never reached.
 */
function fiveOf(points: readonly CurvePoint[]): SlidValue {
  const there = inOrder(points);
  const last = there.at(-1) ?? { x: 0, y: 0 };
  const before = there.at(-2) ?? { x: last.x - 1, y: last.y - 1 };
  const slope = (last.y - before.y) / (last.x - before.x);
  const [a, b, c, e, fifth] = [
    ...(there.length > 0 ? there : [last]),
    ...CurveKnots.map((_, i) => ({
      ...{ x: last.x + i + 1, y: last.y + slope * (i + 1) },
    })),
  ];
  return {
    places: d.vec4f(a!.x, b!.x, c!.x, e!.x),
    heights: d.vec4f(a!.y, b!.y, c!.y, e!.y),
    ...{ lastPlace: fifth!.x, lastHeight: fifth!.y, end: last.x },
  };
}

/** What five points at most do to any place, outside a shader. */
export function curveThrough(points: readonly CurvePoint[], x: number): number {
  return curveAt(fiveOf(points), x);
}

const groupOf = (channel: (typeof CurveChannels)[number]) =>
  channel[0]!.toUpperCase() + channel.slice(1);

const nameOf = (channel: (typeof CurveChannels)[number]) =>
  channel === "all" ? "Curve" : `${groupOf(channel)} curve`;

/** The ends of the line, and points that are not there until they are placed. */
const Points = [
  { id: "Black", label: "black point", x: 0, y: 0 },
  ...Array.from({ length: 8 }, (_, i) => ({
    ...{ id: `Point${i + 1}`, label: `point ${i + 1}`, x: -1, y: 0 },
  })),
  { id: "White", label: "white point", x: 1, y: 1 },
] as const;

/** The tone that a slider is about, with its channel as low and high as it goes. */
const trackOf = (
  channel: (typeof CurveChannels)[number],
  tone: number,
): Track =>
  [-0.5, 0, 0.5].map((by) => {
    const of = (own: "red" | "green" | "blue") =>
      moves(channel, own) ? Math.min(1, Math.max(0, tone + by)) : tone;
    return [of("red"), of("green"), of("blue")];
  });

/** A gray of one brightness, with its channel at another. */
const groundOf =
  (channel: (typeof CurveChannels)[number]): Ground =>
  (x, y) => {
    const of = (own: "red" | "green" | "blue") => (moves(channel, own) ? y : x);
    return [of("red"), of("green"), of("blue")];
  };

/** Where all channels are held, after all curves. */
const Limits = {
  whiteLimit: { label: "White limit", default: 1, min: 0.5, max: 1 },
  whiteSoftness: { label: "White softness", default: 0, min: 0, max: 1 },
  blackLimit: { label: "Black limit", default: 0, min: 0, max: 0.5 },
  blackSoftness: { label: "Black softness", default: 0, min: 0, max: 1 },
} as const;

const Unit = { max: 1, step: 0.01 } as const;
const Folded = { place: "folded" } as const;

const knotLabel = (
  channel: (typeof CurveChannels)[number],
  knot: (typeof CurveKnots)[number],
) => `${nameOf(channel)} ${knot.toLowerCase()}`;

const movableOf = (channel: (typeof CurveChannels)[number]) =>
  movablePoints(
    CurveKnots.map((knot, i) => ({
      ...{ param: `${channel}${knot}`, at: i / 4 },
      ...{ label: knotLabel(channel, knot), group: groupOf(channel) },
    })),
  );

const params = paramTable<string>([
  ...CurveChannels.flatMap((channel) => {
    const group = groupOf(channel);
    const name = nameOf(channel);
    return [
      ...CurveKnots.map(
        (knot, i) =>
          [
            `${channel}${knot}`,
            {
              ...{ label: knotLabel(channel, knot), group },
              ...{ default: 0, min: -0.5, max: 0.5, step: 0.01 },
              track: () => trackOf(channel, i / 4),
            },
          ] as const,
      ),
      ...movableOf(channel).params,
      ...Points.flatMap(({ id, label, x, y }) => {
        const isOptional = x < 0;
        const from = isOptional ? "from, or -1 without it" : "from";
        return [
          [
            `${channel}${id}In`,
            {
              ...{ label: `${name} ${label}, ${from}`, group, ...Unit },
              ...{ default: x, min: isOptional ? -1 : 0 },
            },
          ],
          [
            `${channel}${id}Out`,
            {
              ...{ label: `${name} ${label}`, group, ...Unit },
              ...{ default: y, min: 0 },
            },
          ],
        ] as const;
      }),
      [
        `${channel}Strength`,
        {
          ...{ label: `${name} strength`, group, ...Folded },
          ...{ default: 1, min: 0, ...Unit },
        },
      ] as const,
    ];
  }),
  ...Object.entries(Limits).map(
    ([param, limit]) =>
      [
        param,
        { ...limit, ...Folded, group: groupOf("all"), step: 0.01 },
      ] as const,
  ),
]);

const controls = CurveChannels.map((channel): PointsControl => {
  const named = { label: "Tone curve", group: groupOf(channel) };
  return {
    ...{ kind: "points", ...named, ground: groundOf(channel) },
    points: Points.map(({ id }) => ({
      ...{ x: `${channel}${id}In`, y: `${channel}${id}Out` },
    })),
    strength: `${channel}Strength`,
    over: { points: movableOf(channel).points },
  };
});

/** The points of a curve that are there, from left to right. */
const placedPoints = (
  { points }: PointsControl,
  values: Readonly<Record<string, number>>,
) =>
  inOrder(
    points
      .map(({ x, y }) => ({ x: values[x]!, y: values[y]! }))
      .filter(({ x }) => x >= 0),
  );

const Count = Points.length;

/** The curve for brightness, which most photos do without. */
const LightCurve = d.struct({
  /** 0 if it changes nothing. */
  used: d.u32,
  x: d.arrayOf(d.f32, Count),
  y: d.arrayOf(d.f32, Count),
  slope: d.arrayOf(d.f32, Count),
  slid: Slid,
  strength: d.f32,
});

/**
 * What the shader is given: a part of each vector is for one curve, of all
 * colors and of each primary.
 */
const Curves = d.struct({
  /** 1 if there are points to go through, which takes the most time. */
  bent: d.u32,
  x: d.arrayOf(d.vec4f, Count),
  y: d.arrayOf(d.vec4f, Count),
  slope: d.arrayOf(d.vec4f, Count),
  /** What the sliders do to each curve. */
  slid: d.arrayOf(Slid, 4),
  strength: d.vec4f,
  light: LightCurve,
  /** 1 if there are limits. Without them, what is over white stays there. */
  held: d.u32,
  white: RollOff,
  /** Counted from white, as if the photo were a negative. */
  black: RollOff,
});

type Values = Readonly<Record<string, number>>;

/** How high the sliders of a curve hold it, and where. */
const slidBy = ({ over }: PointsControl, values: Values) =>
  fiveOf(
    over.points
      .map(({ param, place }) => ({
        x: values[place]!,
        y: Math.min(1, Math.max(0, values[place]! + values[param]!)),
      }))
      .filter(({ x }) => x >= 0),
  );

const limitsOf = ({
  whiteLimit = 1,
  whiteSoftness = 0,
  blackLimit = 0,
  blackSoftness = 0,
}: Values) => {
  const isFree =
    whiteLimit === 1 &&
    blackLimit === 0 &&
    whiteSoftness === 0 &&
    blackSoftness === 0;
  return {
    held: isFree ? 0 : 1,
    white: { limit: whiteLimit, soft: whiteSoftness },
    black: { limit: 1 - blackLimit, soft: blackSoftness },
  };
};

/** The points of a curve for the shader, as many as there can be. */
const rowsOf = (control: PointsControl, values: Values) => {
  const points = withSlopes(placedPoints(control, values));
  // Those past the last stand on it, and are never reached.
  return Array.from({ length: Count }, (_, i) => points[i] ?? points.at(-1)!);
};
type Rows = ReturnType<typeof rowsOf>;

const isLine = (rows: Rows) =>
  rows.every(({ x, y }) => x === y) && rows[0]!.x === 0 && rows.at(-1)!.x === 1;

function lightOf(
  control: PointsControl,
  values: Values,
): d.Infer<typeof LightCurve> {
  const rows = rowsOf(control, values);
  const isSlid = control.over.points.some(({ param }) => values[param] !== 0);
  return {
    used: isLine(rows) && !isSlid ? 0 : 1,
    x: rows.map(({ x }) => x),
    y: rows.map(({ y }) => y),
    slope: rows.map(({ slope }) => slope),
    slid: slidBy(control, values),
    strength: values[control.strength]!,
  };
}

const [light, ...colors] = [
  controls[CurveChannels.indexOf("brightness")]!,
  ...controls.filter((_, i) => CurveChannels[i] !== "brightness"),
];

function toShaderCurves(values: Values): d.Infer<typeof Curves> {
  const curves = colors.map((control) => rowsOf(control, values));
  const rows = (of: "x" | "y" | "slope") =>
    Array.from({ length: Count }, (_, i) => {
      const [all, red, green, blue] = curves.map((points) => points[i]![of]);
      return d.vec4f(all!, red!, green!, blue!);
    });
  const [one, two, three, four] = colors.map(
    ({ strength }) => values[strength]!,
  );
  return {
    ...{ bent: curves.every(isLine) ? 0 : 1, x: rows("x"), y: rows("y") },
    slope: rows("slope"),
    slid: colors.map((control) => slidBy(control, values)),
    strength: d.vec4f(one!, two!, three!, four!),
    light: lightOf(light, values),
    ...limitsOf(values),
  };
}

/** A point of three curves at once. */
const KnotSchema = d.struct({ x: d.vec3f, y: d.vec3f, slope: d.vec3f });
type Knot = d.Infer<typeof KnotSchema>;

/** From one point to the next, and level after it. Before it, `y` stays. */
const goOn = (tone: d.v3f, y: d.v3f, start: Knot, end: Knot): d.v3f => {
  "use gpu";
  const width = std.max(end.x.sub(start.x), d.vec3f(0.0001));
  const t = std.saturate(tone.sub(start.x).div(width));
  const rest = d.vec3f(1).sub(t);
  const straight = t.mul(t).mul(d.vec3f(3).sub(t.mul(2)));
  const bent = start.slope.mul(rest).sub(end.slope.mul(t));
  const along = start.y
    .add(end.y.sub(start.y).mul(straight))
    .add(bent.mul(width).mul(t).mul(rest));
  return std.select(y, along, std.gt(tone, start.x));
};

/** What the points make of a tone, and on top what the sliders do to it. */
const both = (tone: d.v3f, through: d.v3f, over: d.v3f): d.v3f => {
  "use gpu";
  const past = tone.sub(std.saturate(tone));
  return std.saturate(through.add(over.sub(tone))).add(past);
};

/** How much brighter or darker the curve for brightness makes a color. */
const lighterBy = (from: number, p: d.Infer<typeof LightCurve>): number => {
  "use gpu";
  const inside = std.saturate(from);
  let through = d.vec3f(p.y[0]!);
  for (let i = 1; i < Count; i++) {
    const start = KnotSchema({
      x: d.vec3f(p.x[i - 1]!),
      y: d.vec3f(p.y[i - 1]!),
      slope: d.vec3f(p.slope[i - 1]!),
    });
    const end = KnotSchema({
      x: d.vec3f(p.x[i]!),
      y: d.vec3f(p.y[i]!),
      slope: d.vec3f(p.slope[i]!),
    });
    through = goOn(d.vec3f(inside), through, start, end);
  }
  const over = d.vec3f(curveAt(p.slid, from));
  return (both(d.vec3f(from), through, over).x - from) * p.strength;
};

/** Between the limits, both of which can be soft. */
const hold = (
  value: number,
  white: d.Infer<typeof RollOff>,
  black: d.Infer<typeof RollOff>,
): number => {
  "use gpu";
  const under = rollOff(value, white.limit, white.soft);
  return 1 - rollOff(1 - under, black.limit, black.soft);
};

/** What a curve makes of a tone from 0 to 1. */
export interface CurvedTone {
  /** Where the line is. */
  readonly y: number;
  /** How much of that is from the sliders. */
  readonly over: number;
  /** What comes out, by how strong the curve is and between the limits. */
  readonly out: number;
}

/** What a control does to the tones, as the shader has it. */
export function toneCurveOf(
  control: PointsControl,
  values: Values,
): (tone: number) => CurvedTone {
  const points = withSlopes(placedPoints(control, values));
  const knots = points.map(({ x, y, slope }) =>
    KnotSchema({ x: d.vec3f(x), y: d.vec3f(y), slope: d.vec3f(slope) }),
  );
  const slid = slidBy(control, values);
  const strength = values[control.strength]!;
  const { held, white, black } = limitsOf(values);
  return (tone) => {
    const at = d.vec3f(tone);
    const through = knots
      .slice(1)
      .reduce((y, end, i) => goOn(at, y, knots[i]!, end), knots[0]!.y);
    const over = curveAt(slid, tone);
    const { x: y } = both(at, through, d.vec3f(over));
    const mixed = tone + (y - tone) * strength;
    return {
      ...{ y, over: over - tone },
      out: held === 1 ? hold(mixed, white, black) : mixed,
    };
  };
}

/** The same for one tone. */
export const toneCurveAt = (
  control: PointsControl,
  values: Values,
  tone: number,
): CurvedTone => toneCurveOf(control, values)(tone);

type CurvesValue = d.Infer<typeof Curves>;

/** The points of the curve for all colors at once, for each primary. */
const throughAll = (color: d.v3f, p: CurvesValue): d.v3f => {
  "use gpu";
  const tone = std.saturate(color);
  if (p.bent === 0) {
    return tone;
  }
  let through = d.vec3f(p.y[0]!.x);
  for (let i = 1; i < Count; i++) {
    const start = KnotSchema({
      x: d.vec3f(p.x[i - 1]!.x),
      y: d.vec3f(p.y[i - 1]!.x),
      slope: d.vec3f(p.slope[i - 1]!.x),
    });
    const end = KnotSchema({
      x: d.vec3f(p.x[i]!.x),
      y: d.vec3f(p.y[i]!.x),
      slope: d.vec3f(p.slope[i]!.x),
    });
    through = goOn(tone, through, start, end);
  }
  return through;
};

/** The points of the curves that red, green and blue have of their own. */
const throughEach = (color: d.v3f, p: CurvesValue): d.v3f => {
  "use gpu";
  const tone = std.saturate(color);
  if (p.bent === 0) {
    return tone;
  }
  let through = d.vec3f(p.y[0]!.yzw);
  for (let i = 1; i < Count; i++) {
    const start = KnotSchema({
      x: p.x[i - 1]!.yzw,
      y: p.y[i - 1]!.yzw,
      slope: p.slope[i - 1]!.yzw,
    });
    const end = KnotSchema({
      x: p.x[i]!.yzw,
      y: p.y[i]!.yzw,
      slope: p.slope[i]!.yzw,
    });
    through = goOn(tone, through, start, end);
  }
  return through;
};

/** Tone curves for all colors, for how bright they are, and each primary. */
export const curve = defineColorPlugin({
  id: "curve",
  label: "Curve",
  icon: "spline",
  apart: true,
  stage: "tone",
  workspace: "color",
  controls,
  params,
  prepared: { schema: Curves, from: toShaderCurves },
  apply: (color, p) => {
    "use gpu";
    const whole = both(
      color,
      throughAll(color, p),
      d.vec3f(
        curveAt(p.slid[0]!, color.x),
        curveAt(p.slid[0]!, color.y),
        curveAt(p.slid[0]!, color.z),
      ),
    );
    const all = color.add(whole.sub(color).mul(p.strength.x));
    const each = both(
      all,
      throughEach(all, p),
      d.vec3f(
        curveAt(p.slid[1]!, all.x),
        curveAt(p.slid[2]!, all.y),
        curveAt(p.slid[3]!, all.z),
      ),
    );
    let made = all.add(each.sub(all).mul(p.strength.yzw));
    if (p.light.used === 1) {
      // The same for all three, so what sets them apart stays.
      made = made.add(lighterBy(luma(made), p.light));
    }
    if (p.held === 0) {
      return made;
    }
    return d.vec3f(
      hold(made.x, p.white, p.black),
      hold(made.y, p.white, p.black),
      hold(made.z, p.white, p.black),
    );
  },
});
