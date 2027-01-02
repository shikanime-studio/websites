import type { ColorEffect } from "../photo-effect";
import {
  curvesAsControls,
  curvesAsParams,
} from "@shikanime-studio/images/effect-curves";
import { levelTable } from "@shikanime-studio/images/level-curve";
import { Record } from "effect";
import * as fc from "fast-check";
import { d } from "typegpu";
import { brightness, curvesFrom } from "../sealed/shader";

/** Runs the pixel function of an effect on small pictures, without a GPU. */

export const anyLevel = fc.double({ min: 0, max: 1, noNaN: true });
/** Any color a photo can have. */
export const anyColor = fc
  .tuple(anyLevel, anyLevel, anyLevel)
  .map(([red, green, blue]) => d.vec3f(red, green, blue));

/** Wide enough for a pixel in the middle to be far from every edge. */
export const PictureSide = 11;
const Middle = (PictureSide - 1) / 2;

export const anyPicture = fc.array(anyColor, {
  minLength: PictureSide ** 2,
  maxLength: PictureSide ** 2,
});

/** The picture that has this at each place. */
export const pictureOf = (colorAt: (x: number, y: number) => d.v3f) =>
  Array.from({ length: PictureSide ** 2 }, (_, i) =>
    colorAt(i % PictureSide, Math.floor(i / PictureSide)),
  );

/** In the middle of its pixel, as the shader is given it. */
export const middle = () => d.vec2f(Middle + 0.5);

export const middleOf = (picture: readonly d.v3f[]): d.v3f =>
  picture[Middle * PictureSide + Middle]!;

/** All that an effect is given, except for its sliders and passes. */
export const toolsOn = (picture: readonly d.v3f[]) => ({
  drawing: { size: d.vec2f(PictureSide), unit: 1, round: 0, scale: 1 },
  read: (at: d.v2f) =>
    picture[Math.floor(at.y) * PictureSide + Math.floor(at.x)]!,
  pictures: {},
  brightness,
});

type Numbers = readonly [number, number, number];

/** What an effect of colors makes of one. What is not set has its default. */
export function applyColor<Name extends string, Curves extends string>(
  effect: ColorEffect<Name, Curves>,
  set: Readonly<Record<string, number>>,
  color: Numbers,
  place?: d.v2f,
): [number, number, number];
export function applyColor(
  { sliders, curves = {}, color }: ColorEffect<string, string>,
  set: Readonly<Record<string, number>>,
  [red, green, blue]: Numbers,
  place = d.vec2f(0.5),
): [number, number, number] {
  const specs = { ...sliders, ...curvesAsParams(curves, sliders) };
  const values = Record.map(
    specs,
    ({ default: initial }, name) => set[name] ?? initial,
  );
  let heights: ReturnType<typeof levelTable> | undefined;
  const table = {
    /** Large, so only for an effect that reads its curves. */
    get $() {
      return (heights ??= levelTable(curvesAsControls(curves), values));
    },
  };
  const colorAt = color({
    ...{ sliders: values, curves: curvesFrom(curves, table), brightness },
  });
  const { x, y, z } = colorAt(d.vec3f(red, green, blue), place);
  return [x, y, z];
}
