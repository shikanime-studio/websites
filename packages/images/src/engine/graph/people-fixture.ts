import type { FoundPeople } from "./people";
import * as fc from "fast-check";
import { Full, PhotoParts } from "./people";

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
    });
  });
