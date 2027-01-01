import type { CurveControl, ParamSpec, SlidPoints } from "../plugin";
import { d, std } from "typegpu";
import { heightAt, inOrder, withSlopes } from "./curve-points";

/**
 * Curves that bend away from a level line. A shader would go through all points
 * for every pixel, so it is given how high the curves are at even distances.
 */

type Values = Readonly<Record<string, number>>;

/**
 * Points start at twelfths and at quarters, and so at one of these. The
 * shader has a copy of the table for each pixel, which is why it is short.
 */
export const LevelSteps = 96;

/** Up to four curves, a part of each vector for one. */
export const LevelTable = d.arrayOf(d.vec4f, LevelSteps + 1);

/** How high a curve is at a place from 0 to 1. */
export function levelCurveOf(
  { axis, points, added }: CurveControl,
  values: Values,
): (x: number) => number {
  const placed = [
    ...points.map(({ param, place }) => ({
      ...{ x: values[place]!, y: values[param]! },
    })),
    ...added.map(({ x, y }) => ({ x: values[x]!, y: values[y]! })),
  ].filter(({ x }) => x >= 0);
  // Hues go on where they end, so a curve over them bends evenly there too. The
  // outermost points bend otherwise, which three turns away is no longer felt.
  const turns = axis === "hue" ? [-3, -2, -1, 0, 1, 2, 3] : [0];
  const around = turns.flatMap((turn) =>
    placed
      .filter(({ x }) => axis !== "hue" || x < 1)
      .map(({ x, y }) => ({ x: x + turn, y })),
  );
  const sloped = withSlopes(inOrder(around));
  return (x) => Math.min(1, Math.max(-1, heightAt(sloped, x)));
}

/** How many curves a shader can have: each is a part of the vectors. */
export const MostCurves = 4;

/**
 * Reads one curve of a table, in a shader. Hues begin again where they end, and
 * the others stay as they are past their ends.
 */
export const levelReader = (
  table: { readonly $: readonly d.v4f[] },
  { axis, part }: Pick<CurveControl, "axis"> & { readonly part: number },
) => {
  const isHue = axis === "hue";
  return (at: number): number => {
    "use gpu";
    const inside = std.select(std.saturate(at), std.fract(at), isHue);
    const along = inside * LevelSteps;
    const index = d.i32(std.min(std.floor(along), LevelSteps - 1));
    return std.mix(
      table.$[index]![part]!,
      table.$[index + 1]![part]!,
      along - d.f32(index),
    );
  };
};

/** The heights of these curves for a shader. */
export function levelTable(
  controls: readonly CurveControl[],
  values: Values,
): d.v4f[] {
  const curves = controls.map((control) => levelCurveOf(control, values));
  return Array.from({ length: LevelSteps + 1 }, (_, i) => {
    const [x = 0, y = 0, z = 0, w = 0] = curves.map((at) => at(i / LevelSteps));
    return d.vec4f(x, y, z, w);
  });
}

/** What a parameter of where a point is can be: below 0 it is not there. */
export const PlaceRange = { min: -1, max: 1, step: 0.01 } as const;

interface Slid {
  readonly param: string;
  readonly at: number;
  /** What the point is called, with its slider. */
  readonly label: string;
  readonly group?: string;
}

/** Points that have sliders, and the parameters of where each of them is. */
export function movablePoints(slid: readonly Slid[]) {
  const points: SlidPoints = slid.map(({ param, at }) => ({
    ...{ param, at, place: `${param}At` },
  }));
  const params = slid.map(
    ({ param, at, label, group }): readonly [string, ParamSpec] => [
      `${param}At`,
      {
        ...{ label: `${label}, at, or -1 without it`, default: at },
        ...PlaceRange,
        ...(group !== undefined && { group }),
      },
    ],
  );
  return { points, params };
}

const FreeCount = 8;

/** Points for a curve that are not there until they are placed. */
export function freePoints(id: string, name: string, group: string) {
  const slots = Array.from({ length: FreeCount }, (_, i) => ({
    ...{ x: `${id}Point${i + 1}In`, y: `${id}Point${i + 1}Out` },
    label: `${name} point ${i + 1}`,
  }));
  const spec = { group, min: -1, max: 1, step: 0.01 };
  return {
    added: slots.map(({ x, y }) => ({ x, y })),
    params: slots.flatMap(
      ({ x, y, label }) =>
        [
          [
            x,
            { ...spec, label: `${label}, at, or -1 without it`, default: -1 },
          ],
          [y, { ...spec, label, default: 0 }],
        ] as const,
    ),
  };
}
