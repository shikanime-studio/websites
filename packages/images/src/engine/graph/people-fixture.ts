import type { FoundPeople, Outline } from "./people";
import * as fc from "fast-check";
import { FaceParts, Full, PhotoParts } from "./people";

const place = fc.double({ min: -0.2, max: 1.2, noNaN: true });

/** Any outlines of parts of the faces of so many people. */
export const anyOutlines = (count: number): fc.Arbitrary<Outline[]> =>
  fc.array(
    fc.record({
      person: fc.nat({ max: Math.max(0, count - 1) }),
      part: fc.constantFrom(...FaceParts),
      soft: fc.double({ min: 0, max: 0.1, noNaN: true }),
      loops: fc.array(
        fc.array(fc.tuple(place, place), { minLength: 3, maxLength: 12 }),
        { minLength: 1, maxLength: 2 },
      ),
    }),
    { maxLength: count === 0 ? 0 : 6 },
  );

/** Any people in a small photo, a few places of it shared between parts. */
export const anyPeople: fc.Arbitrary<FoundPeople> = fc
  .record({
    width: fc.integer({ min: 1, max: 8 }),
    height: fc.integer({ min: 1, max: 8 }),
    count: fc.integer({ min: 0, max: 4 }),
  })
  .chain(({ width, height, count }) => {
    const places = { minLength: width * height, maxLength: width * height };
    return fc.record({
      ...{ width: fc.constant(width), height: fc.constant(height) },
      count: fc.constant(count),
      people: fc.uint8Array({ ...places, max: Math.max(0, count - 1) }),
      parts: fc
        .array(
          fc.record({
            first: fc.nat({ max: PhotoParts.length - 1 }),
            second: fc.nat({ max: PhotoParts.length - 1 }),
            amount: fc.nat({ max: Full }),
          }),
          places,
        )
        .map((shares) => {
          const parts = new Uint8Array(shares.length * PhotoParts.length);
          shares.forEach(({ first, second, amount }, at) => {
            parts[first * shares.length + at]! += amount;
            parts[second * shares.length + at]! += Full - amount;
          });
          return parts;
        }),
      outlines: anyOutlines(count),
    });
  });
