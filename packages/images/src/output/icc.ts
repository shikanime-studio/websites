import type { Bytes } from "./bytes";
import type { ColorSpace, Curve, Vector } from "./color-space";
import { concat, latin, u16, u32 } from "./bytes";
import {
  ProfileWhite,
  toProfile,
  toProfileWhite,
  transpose,
} from "./color-space";

/**
 * Color profiles (ICC.1:2010, version 4.3), written from scratch. One tells
 * other programs what the numbers of a photo look like.
 */

const fixed = (...values: readonly number[]): Bytes =>
  u32(...values.map((value) => Math.round(value * 65536)));

const xyz = (value: Vector): Bytes =>
  concat(latin("XYZ "), u32(0), fixed(...value));

const text = (value: string): Bytes => {
  const letters = u16(...Array.from(value, (char) => char.charCodeAt(0)));
  return concat(
    latin("mluc"),
    u32(0, 1, 12),
    latin("enUS"),
    u32(letters.length, 28),
    letters,
  );
};

/** From a number back to light. */
function curveOf(curve: Curve | "linear"): Bytes {
  const start = concat(latin("para"), u32(0));
  if (curve === "linear") return concat(start, u16(0, 0), fixed(1));
  if (curve === "srgb") {
    const parts = fixed(2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045);
    return concat(start, u16(3, 0), parts);
  }
  return concat(start, u16(0, 0), fixed(curve.gamma));
}

const HeaderSize = 128;

/** `isLinear` is for a file that keeps light as it is, without a curve. */
export function iccProfile(space: ColorSpace, isLinear = false): Bytes {
  const [red, green, blue] = transpose(toProfile(space));
  const curve = curveOf(isLinear ? "linear" : space.curve);
  const tags = [
    ["desc", text(isLinear ? `${space.name} linear` : space.name)],
    ["cprt", text("No copyright, use freely")],
    ["wtpt", xyz(ProfileWhite)],
    [
      "chad",
      concat(latin("sf32"), u32(0), fixed(...toProfileWhite(space).flat())),
    ],
    ["rXYZ", xyz(red)],
    ["gXYZ", xyz(green)],
    ["bXYZ", xyz(blue)],
    ["rTRC", curve],
    ["gTRC", curve],
    ["bTRC", curve],
  ] as const;

  const dataAt = HeaderSize + 4 + tags.length * 12;
  const places = new Map<Bytes, number>();
  const data: Bytes[] = [];
  let next = dataAt;
  for (const [, bytes] of tags) {
    // The three curves are one.
    if (places.has(bytes)) continue;
    const padded = concat(bytes, new Uint8Array(-bytes.length & 3));
    places.set(bytes, next);
    data.push(padded);
    next += padded.length;
  }
  const table = tags.map(([name, bytes]) =>
    concat(latin(name), u32(places.get(bytes) ?? 0, bytes.length)),
  );
  const header = concat(
    u32(next, 0, 0x04300000),
    latin("mntrRGB XYZ "),
    // Made at the start of 2026: a file must not differ by when it was made.
    u16(2026, 1, 1, 0, 0, 0),
    latin("acsp"),
    new Uint8Array(24),
    // Relative colorimetric.
    u32(1),
    fixed(...ProfileWhite),
    new Uint8Array(HeaderSize - 80),
  );
  return concat(header, u32(tags.length), ...table, ...data);
}
