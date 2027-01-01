import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Place } from "../internal/find/faces";
import type { HandLooks } from "../internal/find/hands";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";

/** Bare hands held open, of which it is known how each of them lies. */

/** Lengths are in heights of the photo. */
export interface OpenHand {
  /** Its wrist. */
  readonly x: number;
  readonly y: number;
  /** From there to the knuckles. */
  readonly long: number;
  readonly turn: number;
  readonly isRight: boolean;
  /** Whether its back is to the camera. */
  readonly isBack: boolean;
}

/** The back of a right hand, for the length of its palm. Its fingers point up. */
const Open: readonly Place[] = [
  [0, 0],
  ...([
    [-0.3, -0.15],
    [-0.55, -0.4],
    [-0.75, -0.65],
    [-0.95, -0.85],
  ] as const),
  ...[
    [-0.35, -0.98, 1],
    [-0.05, -1, 1.08],
    [0.22, -0.95, 1],
    [0.45, -0.8, 0.8],
  ].flatMap(([x, y, size]) =>
    [0, 0.45, 0.72, 0.98].map((up): Place => [
      x! * (1 + up * 0.3),
      y! - up * size!,
    ]),
  ),
];

/** The joints of a hand. Its palm is its back seen in a mirror. */
export function jointsOf(hand: OpenHand): readonly Place[] {
  const { x, y, long, turn, isRight, isBack } = hand;
  const [cos, sin] = [Math.cos(turn) * long, Math.sin(turn) * long];
  const mirror = isRight === isBack ? 1 : -1;
  return Open.map(([right, down]) => [
    x + right * mirror * cos - down * sin,
    y + right * mirror * sin + down * cos,
  ]);
}

/** What is found in a photo of hands: skin around each, and a backdrop. */
export function skinOf(
  hands: readonly OpenHand[],
  { width, height }: { readonly width: number; readonly height: number },
  part: "body" | "clothes" = "body",
): FoundPeople {
  const people = new Uint8Array(width * height);
  const parts = new Uint8Array(width * height * PhotoParts.length);
  const joints = hands.map(jointsOf);
  for (let at = 0; at < width * height; at++) {
    const [x, y] = [
      ((at % width) + 0.5) / height,
      (Math.floor(at / width) + 0.5) / height,
    ];
    const whose = joints.findIndex((places, index) =>
      places.some(
        (place) =>
          Math.hypot(place[0] - x, place[1] - y) < hands[index]!.long * 0.2,
      ),
    );
    people[at] = Math.max(0, whose);
    const shown = whose < 0 ? "backdrop" : part;
    parts[PhotoParts.indexOf(shown) * width * height + at] = Full;
  }
  return {
    ...{ width, height, people, parts, count: hands.length },
    ...{ outlines: [], faces: [], bodies: [] },
  };
}

/** Sees all hands that are in the area, and the joints of one in its middle. */
export const lookAtHands = (
  hands: readonly OpenHand[],
): HandLooks<never, never> => ({
  forPalms: ({ x, y, side }) =>
    Effect.sync(() =>
      hands.flatMap((hand) => {
        const inArea = ([right, down]: Place): Place => [
          (right - x) / side + 0.5,
          (down - y) / side + 0.5,
        ];
        const joints = jointsOf(hand);
        const [wrist, knuckle] = [inArea(joints[0]!), inArea(joints[9]!)];
        const middle: Place = [
          (wrist[0] + knuckle[0]) / 2,
          (wrist[1] + knuckle[1]) / 2,
        ];
        if (middle.some((share) => share < 0 || share > 1)) return [];
        const size = (hand.long * 1.2) / side;
        return [{ score: 0.9, middle, side: size, wrist, knuckle }];
      }),
    ),
  atHand: ({ x, y, side, turn }) =>
    Effect.sync(() => {
      const away = (hand: OpenHand) => {
        const [right, down] = jointsOf(hand)[9]!;
        return Math.hypot(right - x, down - y);
      };
      const nearest = hands.toSorted((a, b) => away(a) - away(b))[0]!;
      const isUpright = Math.cos(nearest.turn - turn) > 0.9;
      const [cos, sin] = [Math.cos(-turn), Math.sin(-turn)];
      return {
        ...{ score: isUpright ? 0.9 : 0.1, isRight: nearest.isRight },
        points: jointsOf(nearest).map(([a, b]): Place => {
          const [right, down] = [a - x, b - y];
          return [
            (right * cos - down * sin) / side + 0.5,
            (right * sin + down * cos) / side + 0.5,
          ];
        }),
      };
    }),
});

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

/** One that is all in a photo which is 1.5 times as wide as it is high. */
export const anyHand: fc.Arbitrary<OpenHand> = fc.record({
  ...{ x: number(0.6, 0.9), y: number(0.45, 0.55), long: number(0.08, 0.16) },
  ...{ turn: number(-3, 3), isRight: fc.boolean(), isBack: fc.boolean() },
});
