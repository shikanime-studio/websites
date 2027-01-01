import { Schema, SchemaTransformation } from "effect";

/** What a page can ask about places. */

const { isMaxLength, isMinLength, isPattern } = Schema;

const COORDINATES = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/;

/** "48.85,2.35" */
export const CoordinatesText = Schema.String.check(isPattern(COORDINATES)).pipe(
  Schema.decodeTo(
    Schema.Tuple([Schema.Finite, Schema.Finite]),
    SchemaTransformation.transform({
      decode: (text) => {
        const [lat = "", lon = ""] = text.split(",");
        return [Number(lat), Number(lon)] as const;
      },
      encode: ([lat, lon]) => `${String(lat)},${String(lon)}`,
    }),
  ),
);

/** Part of the name of a place. */
export const PlaceQuery = Schema.Trim.check(isMaxLength(120), isMinLength(3));
