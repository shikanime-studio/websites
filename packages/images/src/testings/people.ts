import type { Body, Face, FoundPeople, Outline } from "../engine/graph/people";
import * as fc from "fast-check";
import {
  BodyParts,
  FaceParts,
  Full,
  HandParts,
  PhotoParts,
} from "../engine/graph/people";

const place = fc.double({ min: -0.2, max: 1.2, noNaN: true });

/** Any outlines of parts of the faces and hands of so many people. */
export const anyOutlines = (count: number): fc.Arbitrary<Outline[]> =>
  fc.array(
    fc.record({
      person: fc.nat({ max: Math.max(0, count - 1) }),
      part: fc.constantFrom(...FaceParts, ...HandParts),
      soft: fc.double({ min: 0, max: 0.1, noNaN: true }),
      loops: fc.array(
        fc.array(fc.tuple(place, place), { minLength: 3, maxLength: 12 }),
        { minLength: 1, maxLength: 2 },
      ),
    }),
    { maxLength: count === 0 ? 0 : 6 },
  );

/** Everything of an upright face has its mirror image on the other side. */
interface Pose {
  readonly person: number;
  /** Between the eyes, as fractions of the photo. */
  readonly x: number;
  readonly y: number;
  /** How far the eyes are apart, in heights of the photo. */
  readonly size: number;
  readonly turn: number;
  /** How wide the face is at the ears. */
  readonly wide: number;
}

function faceOf(pose: Pose, aspect: number): Face {
  const { person, x, y, size, turn, wide } = pose;
  const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
  const at = (right: number, below: number): readonly [number, number] => [
    x + (right * cos - below * sin) / aspect,
    y + right * sin + below * cos,
  ];
  const both = (right: number, below: number) =>
    [at(-right, below), at(right, below)] as const;
  return {
    ...{ person, forehead: at(0, -1), chin: at(0, 1.8) },
    ...{ eyes: both(0.5, 0), nose: both(0.27, 0.72) },
    mouth: both(0.4, 1.15),
    edge: Array.from({ length: 21 }, (_, i) => {
      const angle = (i / 20) * Math.PI;
      return at(-Math.cos(angle) * wide, Math.sin(angle) * 1.8);
    }),
  };
}

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const look = { turn: number(-Math.PI, Math.PI), wide: number(0.9, 1.2) };

/** Anyone's face, whichever way it is turned. `aspect` is that of the photo. */
export const anyFace = (
  aspect: number,
  person: fc.Arbitrary<number> = fc.constant(0),
): fc.Arbitrary<Face> =>
  fc
    .record({
      ...{ person, x: number(0, 1), y: number(0, 1) },
      ...{ size: number(0.01, 0.2), ...look },
    })
    .map((pose) => faceOf(pose, aspect));

/** One so far inside of the photo that its edges hold nothing back. */
export const anyWholeFace = (aspect: number): fc.Arbitrary<Face> =>
  fc
    .record({
      ...{ x: number(-1, 1), y: number(-1, 1) },
      ...{ size: number(0.01, 0.12), ...look },
    })
    .map(({ x, y, size: part, ...rest }) => {
      const size = part * Math.min(aspect, 1);
      const inside = (at: number, long: number) =>
        0.5 + at * (0.5 - (3.8 * size) / long);
      return faceOf(
        {
          ...{ ...rest, person: 0, size },
          ...{ x: inside(x, aspect), y: inside(y, 1) },
        },
        aspect,
      );
    });

/** A body that is measured anywhere in the photo. */
export const anyBody = (
  person: fc.Arbitrary<number> = fc.constant(0),
): fc.Arbitrary<Body> => {
  const at = fc.tuple(number(0, 1), number(0, 1));
  return fc.record({
    person,
    sections: fc.array(
      fc.record({
        part: fc.constantFrom(...BodyParts),
        sides: fc.tuple(at, at),
      }),
      { minLength: 1, maxLength: 6 },
    ),
  });
};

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
      faces: fc.array(
        anyFace(width / height, fc.nat({ max: Math.max(0, count - 1) })),
        { maxLength: count },
      ),
      bodies: fc.array(anyBody(fc.nat({ max: Math.max(0, count - 1) })), {
        maxLength: count,
      }),
    });
  });
