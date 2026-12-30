import { Schema } from "effect";

/** The colors a file can hold: which its primaries are, and how light is kept. */

export const ColorSpaceIdSchema = Schema.Literals([
  "srgb",
  "display-p3",
  "adobe-rgb",
  "rec2020",
  "prophoto",
]);
export type ColorSpaceId = typeof ColorSpaceIdSchema.Type;

/** A color without its brightness, as x and y of CIE 1931. */
type Chromaticity = readonly [x: number, y: number];

/** From light to a number: along the curve of sRGB, or a power. */
export type Curve = "srgb" | { readonly gamma: number };

export interface ColorSpace {
  /** What a photographer knows it as, the same in every language. */
  readonly name: string;
  readonly white: Chromaticity;
  readonly red: Chromaticity;
  readonly green: Chromaticity;
  readonly blue: Chromaticity;
  readonly curve: Curve;
  /** Its number for primaries in video and web files (ITU-T H.273), if any. */
  readonly code?: number;
}

const D65: Chromaticity = [0.3127, 0.329];
const D50: Chromaticity = [0.3457, 0.3585];

export const colorSpaces: Readonly<Record<ColorSpaceId, ColorSpace>> = {
  srgb: {
    ...{ name: "sRGB", white: D65, curve: "srgb", code: 1 },
    ...{ red: [0.64, 0.33], green: [0.3, 0.6], blue: [0.15, 0.06] },
  },
  "display-p3": {
    ...{ name: "Display P3", white: D65, curve: "srgb", code: 12 },
    ...{ red: [0.68, 0.32], green: [0.265, 0.69], blue: [0.15, 0.06] },
  },
  "adobe-rgb": {
    ...{ name: "Adobe RGB", white: D65, curve: { gamma: 563 / 256 } },
    ...{ red: [0.64, 0.33], green: [0.21, 0.71], blue: [0.15, 0.06] },
  },
  rec2020: {
    ...{ name: "Rec. 2020", white: D65, curve: "srgb", code: 9 },
    ...{ red: [0.708, 0.292], green: [0.17, 0.797], blue: [0.131, 0.046] },
  },
  prophoto: {
    ...{ name: "ProPhoto RGB", white: D50, curve: { gamma: 1.8 } },
    red: [0.734699, 0.265301],
    green: [0.159597, 0.840403],
    blue: [0.036598, 0.000105],
  },
};

export type Vector = readonly [number, number, number];
/** Row by row. */
export type Matrix = readonly [Vector, Vector, Vector];

const dot = (a: Vector, b: Vector): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const transform = (m: Matrix, v: Vector): Vector => [
  dot(m[0], v),
  dot(m[1], v),
  dot(m[2], v),
];

export const transpose = ([a, b, c]: Matrix): Matrix => [
  [a[0], b[0], c[0]],
  [a[1], b[1], c[1]],
  [a[2], b[2], c[2]],
];

/** What `a` makes of what `b` makes. */
export const multiply = (a: Matrix, b: Matrix): Matrix => {
  const [x, y, z] = transpose(b);
  return transpose([transform(a, x), transform(a, y), transform(a, z)]);
};

const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function invert([a, b, c]: Matrix): Matrix {
  const volume = dot(a, cross(b, c));
  const over = (v: Vector): Vector => [
    v[0] / volume,
    v[1] / volume,
    v[2] / volume,
  ];
  return transpose([over(cross(b, c)), over(cross(c, a)), over(cross(a, b))]);
}

const diagonal = ([a, b, c]: Vector): Matrix => [
  [a, 0, 0],
  [0, b, 0],
  [0, 0, c],
];

const xyzOf = ([x, y]: Chromaticity): Vector => [x / y, 1, (1 - x - y) / y];

/** Linear light of a space to XYZ, where its white is as bright as 1. */
function toXyz({ red, green, blue, white }: ColorSpace): Matrix {
  const primaries = transpose([xyzOf(red), xyzOf(green), xyzOf(blue)]);
  const shares = transform(invert(primaries), xyzOf(white));
  return multiply(primaries, diagonal(shares));
}

/** How eyes are taken to respond to light (Bradford). */
const Cones: Matrix = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296],
];

/** What makes one white look like another. */
function adapt(from: Vector, to: Vector): Matrix {
  const [a, b] = [transform(Cones, from), transform(Cones, to)];
  const gains = diagonal([b[0] / a[0], b[1] / a[1], b[2] / a[2]]);
  return multiply(invert(Cones), multiply(gains, Cones));
}

/** The white that profiles are written for, to their four digits. */
export const ProfileWhite: Vector = [0.9642, 1, 0.8249];

/** Makes the white of a space that of profiles. */
export const toProfileWhite = ({ white }: ColorSpace): Matrix =>
  adapt(xyzOf(white), ProfileWhite);

/** Linear light of a space to the XYZ of profiles. */
export const toProfile = (space: ColorSpace): Matrix =>
  multiply(toProfileWhite(space), toXyz(space));

/** Linear light of sRGB, which photos are edited in, to that of a space. */
export const fromSrgb = (id: ColorSpaceId): Matrix =>
  multiply(invert(toProfile(colorSpaces[id])), toProfile(colorSpaces.srgb));
