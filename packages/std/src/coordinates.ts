import { Schema } from "effect";

const degrees = (most: number) =>
  Schema.Finite.check(Schema.isBetween({ minimum: -most, maximum: most }));

/** How far north, in degrees. */
export const Latitude = degrees(90);

/** How far east, in degrees. */
export const Longitude = degrees(180);
