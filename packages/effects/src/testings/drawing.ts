import * as fc from "fast-check";
import { d } from "typegpu";
import { brightness } from "../sealed/shader";

/** Runs the pixel function of an effect on small pictures, without a GPU. */

const level = fc.double({ min: 0, max: 1, noNaN: true });
export const anyLevel = level;
/** Any color a photo can have. */
export const anyColor = fc
  .tuple(level, level, level)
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
