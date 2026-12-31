import type { ReshapeStroke } from "../engine/graph/overlay";
import * as fc from "fast-check";

/** Any strokes that bend a photo, for tests. */

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

/** Any place on the photo, and mostly not right at its edge. */
export const anyPlace = fc.tuple(within(0, 1), within(0, 1));

export const anyReshapeStroke: fc.Arbitrary<ReshapeStroke> = fc.record({
  kind: fc.constantFrom("push", "grow", "shrink"),
  size: within(0.03, 0.6),
  strength: within(0, 1),
  points: fc
    .array(anyPlace, { minLength: 1, maxLength: 4 })
    .map((places) => places.flat()),
});

export const anyReshape = fc.array(anyReshapeStroke, { maxLength: 4 });
