import { d, std } from "typegpu";

/** Color helpers for plugins. Colors are sRGB encoded unless named linear. */

export const luma = (color: d.v3f): number => {
  "use gpu";
  return std.dot(color, d.vec3f(0.2126, 0.7152, 0.0722));
};

/**
 * A color made this bright. A color has no more to give than all of its
 * strongest channel, so what is brighter turns paler, as a glint does.
 */
export const withLuma = (color: d.v3f, bright: number): d.v3f => {
  "use gpu";
  const even = color.mul(bright / std.max(luma(color), 0.00001));
  const top = std.max(even.x, even.y, even.z);
  const most = std.max(1, bright);
  const over = std.saturate((top - most) / std.max(top - bright, 0.0001));
  return std.mix(even, d.vec3f(bright), over);
};

/** The fully saturated color of a hue, in turns of the wheel. */
export const hueColor = (hue: number): d.v3f => {
  "use gpu";
  const wheel = std.fract(d.vec3f(hue).add(d.vec3f(1, 2 / 3, 1 / 3)));
  return std.saturate(std.abs(wheel.mul(6).sub(3)).sub(1));
};

/** Where a color is on the wheel, from 0 to 1. Grays answer 0. */
export const hueOf = (color: d.v3f): number => {
  "use gpu";
  const top = std.max(color.x, color.y, color.z);
  const chroma = top - std.min(color.x, color.y, color.z);
  if (chroma <= 0.00001) {
    return 0;
  }
  let sixths = (color.x - color.y) / chroma + 4;
  if (color.x === top) {
    sixths = (color.y - color.z) / chroma;
  } else if (color.y === top) {
    sixths = (color.z - color.x) / chroma + 2;
  }
  return std.fract(sixths / 6);
};

/** Red, green and blue, for code that is no shader. */
export type Rgb = readonly [red: number, green: number, blue: number];

/** `hueColor` outside a shader. */
export function hueRgb(hue: number): Rgb {
  const { x, y, z } = hueColor(hue);
  return [x, y, z];
}

/** What a color is: its hue, how far it is from gray, and how bright. */
export function measureColor(rgb: Rgb) {
  const color = d.vec3f(...rgb);
  return {
    hue: hueOf(color),
    chroma: Math.max(...rgb) - Math.min(...rgb),
    brightness: luma(color),
  };
}

/** A hue without brightness: what it adds to a color, and takes from it. */
export const tintOf = (turns: number): d.v3f => {
  "use gpu";
  const pure = hueColor(turns);
  return pure.sub(luma(pure));
};

/** Turn a color around the gray axis, by a fraction of the wheel. */
export const rotateHue = (color: d.v3f, turns: number): d.v3f => {
  "use gpu";
  const angle = turns * 2 * Math.PI;
  const axis = d.vec3f(1 / Math.sqrt(3));
  return color
    .mul(std.cos(angle))
    .add(std.cross(axis, color).mul(std.sin(angle)))
    .add(axis.mul(std.dot(axis, color) * (1 - std.cos(angle))));
};

/*
 * A color that sRGB has no room for has a channel below 0. Both directions
 * mirror the curve there, so that it is still that color when it is exported to
 * a larger space. A screen gets it cut off, see `present`.
 */

export const decodeSrgb = (encoded: d.v3f): d.v3f => {
  "use gpu";
  const color = std.abs(encoded);
  const curve = std.pow(color.add(0.055).div(1.055), d.vec3f(2.4));
  return std
    .select(curve, color.div(12.92), std.le(color, d.vec3f(0.04045)))
    .mul(std.sign(encoded));
};

export const encodeSrgb = (linear: d.v3f): d.v3f => {
  "use gpu";
  const color = std.abs(linear);
  const curve = std
    .pow(color, d.vec3f(1 / 2.4))
    .mul(1.055)
    .sub(0.055);
  return std
    .select(curve, color.mul(12.92), std.le(color, d.vec3f(0.0031308)))
    .mul(std.sign(linear));
};
