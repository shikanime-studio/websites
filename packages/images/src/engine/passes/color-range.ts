import type { Rgb } from "../color-math";
import { Schema } from "effect";
import { d, std } from "typegpu";
import { hueOf, luma, measureColor } from "../color-math";

/**
 * Colors that belong together, such as those of the sky or of skin, so that an
 * overlay changes them and leaves others alone.
 */

/** Everything is from 0 to 1. Saturation is how far a color is from gray. */
export const ColorRangeSchema = Schema.Struct({
  /** The hue in the middle, in turns. */
  hue: Schema.Finite,
  /** The share of all hues; 1 is every one, and grays too. */
  hueWidth: Schema.Finite,
  saturationLow: Schema.Finite,
  saturationHigh: Schema.Finite,
  brightnessLow: Schema.Finite,
  brightnessHigh: Schema.Finite,
  /** How far outside of these it still takes some of a color. */
  softness: Schema.Finite,
  inverted: Schema.Boolean,
});
export type ColorRange = typeof ColorRangeSchema.Type;

export const everyColor: ColorRange = {
  ...{ hue: 0, hueWidth: 1 },
  ...{ saturationLow: 0, saturationHigh: 1 },
  ...{ brightnessLow: 0, brightnessHigh: 1 },
  ...{ softness: 0.1, inverted: false },
};

/** A range as the shader reads it. */
export const RangeSchema = d.struct({
  isLimited: d.u32,
  inverted: d.u32,
  hue: d.f32,
  hueWidth: d.f32,
  saturation: d.vec2f,
  brightness: d.vec2f,
  softness: d.f32,
});

export const toShaderRange = (
  range: ColorRange | undefined,
): d.Infer<typeof RangeSchema> => {
  const given = range ?? everyColor;
  return {
    isLimited: Number(range !== undefined),
    inverted: Number(given.inverted),
    ...{ hue: given.hue, hueWidth: given.hueWidth },
    saturation: d.vec2f(given.saturationLow, given.saturationHigh),
    brightness: d.vec2f(given.brightnessLow, given.brightnessHigh),
    softness: given.softness,
  };
};

/** Below this, a color is as good as gray, and its hue is mere noise. */
export const GrayChroma = 0.05;

/** All of it within the range, and less and less of it outside. */
const fade = (outside: number, softness: number): number => {
  "use gpu";
  return 1 - std.smoothstep(0, std.max(softness, 0.0001), outside);
};

const between = (value: number, ends: d.v2f, softness: number): number => {
  "use gpu";
  const place = std.saturate(value);
  return fade(std.max(ends.x - place, place - ends.y, 0), softness);
};

/** How much of a color a range takes, from 0 to 1. */
export const rangeWeightAt = (
  range: d.Infer<typeof RangeSchema>,
  color: d.v3f,
): number => {
  "use gpu";
  if (range.isLimited === 0) {
    return 1;
  }
  const chroma =
    std.max(color.x, color.y, color.z) - std.min(color.x, color.y, color.z);
  let amount =
    between(chroma, range.saturation, range.softness) *
    between(luma(color), range.brightness, range.softness);
  if (range.hueWidth < 1) {
    const away = std.abs(std.fract(hueOf(color) - range.hue + 0.5) - 0.5);
    // Half as soft as the others, since the furthest hue is half a turn away.
    amount *= fade(std.max(away - range.hueWidth / 2, 0), range.softness / 2);
    amount *= std.smoothstep(0, GrayChroma, chroma);
  }
  if (range.inverted === 1) {
    amount = 1 - amount;
  }
  return amount;
};

/** `rangeWeightAt` outside a shader. */
export const rangeWeight = (range: ColorRange, color: Rgb): number =>
  rangeWeightAt(toShaderRange(range), d.vec3f(...color));

/** Hues next to each other: the first, and how many turns there are. */
interface Arc {
  readonly start: number;
  readonly width: number;
}

const turned = (turns: number) => turns - Math.floor(turns);

/** The shortest arc with all of these in it. It starts where one of them does. */
function around(arcs: readonly Arc[]): Arc {
  let shortest: Arc = { start: 0, width: 1 };
  for (const { start } of arcs) {
    const width = Math.max(
      ...arcs.map((arc) => turned(arc.start - start) + arc.width),
    );
    if (width < shortest.width) shortest = { start, width };
  }
  return shortest;
}

/** Room on both sides of what was picked, for colors much like it. */
const Room = { hue: 0.02, saturation: 0.08, brightness: 0.08 };
/** Numbers in a range have two decimals, as its sliders do. */
const Steps = 100;
const lower = (value: number) => Math.max(0, Math.floor(value * Steps) / Steps);
const upper = (value: number) => Math.min(1, Math.ceil(value * Steps) / Steps);

/** From the lowest value to the highest with some room, or further if so. */
const endsOf = (
  values: readonly number[],
  room: number,
  [low, high]: readonly [number, number] = [1, 0],
) =>
  [
    lower(Math.min(low, Math.min(...values) - room)),
    upper(Math.max(high, Math.max(...values) + room)),
  ] as const;

type Measured = ReturnType<typeof measureColor>;

/** The shortest way around the hues that has all of these in it. */
function huesOf(
  measured: readonly Measured[],
  grown: ColorRange | null | undefined,
): Pick<ColorRange, "hue" | "hueWidth"> {
  // One hue often comes many times, and counts once.
  const hues = new Set(
    measured
      .filter(({ chroma }) => chroma >= GrayChroma)
      .map(({ hue }) => Math.round(hue * 360) / 360),
  );
  const arcs = Array.from(hues, (hue) => ({
    start: hue - Room.hue,
    width: Room.hue * 2,
  }));
  if (grown && grown.hueWidth < 1) {
    const start = grown.hue - grown.hueWidth / 2;
    arcs.push({ start, width: grown.hueWidth });
  }
  const hasGrays = measured.some(({ chroma }) => chroma < GrayChroma);
  // A range of hues leaves grays out, so with them it has to be of all hues.
  const isOfAll = hasGrays || grown?.hueWidth === 1;
  const { start, width } = isOfAll ? { start: 0, width: 1 } : around(arcs);
  const hue = turned(Math.round((start + width / 2) * Steps) / Steps);
  // What rounding the middle takes from one side.
  return { hue: width < 1 ? hue : 0, hueWidth: upper(width + 1 / Steps) };
}

/**
 * A range with all of these colors in it, and those of another range if it has
 * to grow. Grays do not count for the hue unless there is nothing else.
 */
export function rangeOf(
  colors: readonly Rgb[],
  grown?: ColorRange | null,
): ColorRange {
  if (colors.length === 0) return grown ?? everyColor;
  const { softness, inverted } = grown ?? everyColor;
  const measured = colors.map(measureColor);
  const saturation = endsOf(
    measured.map(({ chroma }) => chroma),
    Room.saturation,
    grown ? [grown.saturationLow, grown.saturationHigh] : undefined,
  );
  const brightness = endsOf(
    measured.map((color) => color.brightness),
    Room.brightness,
    grown ? [grown.brightnessLow, grown.brightnessHigh] : undefined,
  );
  return {
    ...huesOf(measured, grown),
    ...{ saturationLow: saturation[0], saturationHigh: saturation[1] },
    ...{ brightnessLow: brightness[0], brightnessHigh: brightness[1] },
    ...{ softness, inverted },
  };
}
