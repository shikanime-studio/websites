import type { Details, SaidDetails } from "../codec/details/details";
import * as fc from "fast-check";
import { tidyDetails } from "../codec/details/details";

/** Details as people type them, with letters that files have trouble with. */

const text = fc.oneof(
  fc.string({ unit: "grapheme", maxLength: 24 }),
  fc.string({ unit: "binary", maxLength: 24 }),
);

const two = (number: number): string => `${number}`.padStart(2, "0");

/** A day that every month has. */
export const anyMoment = fc
  .tuple(
    ...[fc.integer({ min: 1900, max: 2100 }), fc.integer({ min: 1, max: 12 })],
    ...[fc.integer({ min: 1, max: 28 }), fc.nat(23), fc.nat(59), fc.nat(59)],
  )
  .map(
    ([year, month, day, hour, minute, second]) =>
      `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}:${two(second)}`,
  );

const degrees = (most: number) =>
  fc.double({ min: -most, max: most, noNaN: true });

export const anyPlace = fc.record({
  latitude: degrees(90),
  longitude: degrees(180),
});

const all: {
  readonly [Key in keyof Details]: fc.Arbitrary<Details[Key]>;
} = {
  ...{ title: text, description: text, author: text, copyright: text },
  ...{ city: text, country: text },
  keywords: fc.array(text, { maxLength: 4 }),
  takenAt: anyMoment,
  place: fc.option(anyPlace),
};

/** Any of them, also ones that are said to be none. */
export const anySaid: fc.Arbitrary<SaidDetails> = fc
  .record(all, { requiredKeys: [] })
  .map(tidyDetails);
