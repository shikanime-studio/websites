import { Schema } from "effect";

/** Where a photo was taken, in degrees. South and west are below zero. */
export const PlaceSchema = Schema.Struct({
  latitude: Schema.Finite.check(
    Schema.isBetween({ minimum: -90, maximum: 90 }),
  ),
  longitude: Schema.Finite.check(
    Schema.isBetween({ minimum: -180, maximum: 180 }),
  ),
});
export type Place = typeof PlaceSchema.Type;
const isPlace = Schema.is(PlaceSchema);

/** Of a degree: some ten centimeters. Every way to write one holds these. */
const Steps = 1e6;
// Zero that is added makes one of minus zero.
const rounded = (degrees: number): number =>
  Math.round(degrees * Steps) / Steps + 0;

/** A place with as many digits as are kept, or nothing for none on Earth. */
export const placeAt = (latitude: number, longitude: number): Place | null => {
  const place = {
    latitude: rounded(latitude),
    longitude: rounded(longitude),
  };
  return isPlace(place) ? place : null;
};

/** Degrees, minutes and seconds, as EXIF has them. */
export const degreesOf = ([degrees = 0, minutes = 0, seconds = 0]: readonly (
  | number
  | undefined
)[]): number => degrees + minutes / 60 + seconds / 3600;

/** The letters for above and below zero. */
export const Sides = { latitude: ["N", "S"], longitude: ["E", "W"] } as const;
export type Axis = keyof typeof Sides;

export const sideOf = (axis: Axis, degrees: number): string =>
  Sides[axis][degrees < 0 ? 1 : 0];

/** As XMP has it: `48,51.5N`, or `48,51,30N`. */
const Written =
  /^(\d{1,3}),(\d{1,2}(?:\.\d+)?)(?:,(\d{1,2}(?:\.\d+)?))?([NSEW])$/;

/** Nothing for what is not one. */
export function degreesOfXmp(axis: Axis, text: string): number | null {
  const [, degrees, minutes, seconds = "0", side = ""] =
    Written.exec(text) ?? [];
  const [above, below] = Sides[axis];
  if (degrees === undefined || (side !== above && side !== below)) return null;
  const size = degreesOf([degrees, minutes, seconds].map(Number));
  return side === below ? -size : size;
}

export function xmpOfDegrees(axis: Axis, degrees: number): string {
  // In whole steps, so that no minutes ever come out as sixty.
  const steps = Math.round(Math.abs(degrees) * Steps);
  const minutes = ((steps % Steps) * 60) / Steps;
  const whole = Math.floor(steps / Steps);
  return `${whole},${minutes.toFixed(6)}${sideOf(axis, degrees)}`;
}
