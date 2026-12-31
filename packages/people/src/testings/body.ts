import type { Face, FoundPeople } from "@shikanime-studio/images/people";
import type { BodyLook } from "../internal/find/bodies";
import type { Place } from "../internal/find/faces";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";
import { Joints } from "../internal/find/bodies";

/** People like dolls of sticks, of whom it is known how thick each stick is. */

/** Lengths are in heights of the photo. */
export interface Doll {
  /** Between the shoulders. */
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  /** From the shoulders to the hips. All else goes by it. */
  readonly long: number;
  /** Half the widths, for the length. */
  readonly torso: number;
  readonly limbs: number;
}

/** Where the joints are when upright, for the length of the torso. */
const Upright: ReadonlyArray<readonly [number, Place]> = [
  ...([
    [12, [-0.3, 0]],
    [11, [0.3, 0]],
    [24, [-0.2, 1]],
    [23, [0.2, 1]],
  ] as const),
  // The arms are held out, and the legs stand apart.
  ...([
    [14, [-0.9, 0.2]],
    [16, [-1.4, 0.4]],
    [13, [0.9, 0.2]],
    [15, [1.4, 0.4]],
  ] as const),
  ...([
    [26, [-0.4, 1.9]],
    [28, [-0.5, 2.7]],
    [25, [0.4, 1.9]],
    [27, [0.5, 2.7]],
  ] as const),
  ...([[Joints.nose, [0, -0.35]]] as const),
  ...([
    [Joints.middle, [0, 1]],
    [Joints.reach, [0, -0.8]],
  ] as const),
];

/** The joints of a doll, in heights of the photo. */
export function jointsOf({ x, y, turn, long }: Doll): readonly Place[] {
  const [cos, sin] = [Math.cos(turn) * long, Math.sin(turn) * long];
  const places = new Map(
    Upright.map(([joint, [right, down]]) => [
      joint,
      [x + right * cos - down * sin, y + right * sin + down * cos] as const,
    ]),
  );
  return Array.from(
    { length: Joints.reach + 1 },
    (_, joint) => places.get(joint) ?? ([x, y] as const),
  );
}

/** The face of a doll, held so far from how the body is, and so long. */
export function faceOf(
  doll: Doll,
  aspect: number,
  { turn = 0, size = 0.4 }: { turn?: number; size?: number } = {},
): Face {
  const [x, y] = jointsOf(doll)[Joints.nose]!;
  const [cos, sin] = [Math.cos(doll.turn + turn), Math.sin(doll.turn + turn)];
  const at = (right: number, down: number) =>
    [
      (x + (right * cos - down * sin) * size * doll.long) / aspect,
      y + (right * sin + down * cos) * size * doll.long,
    ] as const;
  return {
    ...{ person: 0, forehead: at(0, -0.6), chin: at(0, 0.4) },
    eyes: [at(-0.2, -0.2), at(0.2, -0.2)],
    nose: [at(-0.1, 0), at(0.1, 0)],
    mouth: [at(-0.15, 0.2), at(0.15, 0.2)],
    edge: [],
  };
}

/** How far a place is from a line that ends. */
export function awayFrom([x, y]: Place, [a, b]: readonly [Place, Place]) {
  const [right, down] = [b[0] - a[0], b[1] - a[1]];
  const along =
    ((x - a[0]) * right + (y - a[1]) * down) / (right ** 2 + down ** 2);
  const at = Math.min(1, Math.max(0, along));
  return Math.hypot(x - a[0] - right * at, y - a[1] - down * at);
}

const middleOf = ([a, b]: readonly [Place, Place]): Place => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

/** The sticks of a doll, each with half its width. */
export function sticksOf(doll: Doll) {
  const joints = jointsOf(doll);
  const lineOf = ([from, to]: readonly [number, number]) =>
    [joints[from]!, joints[to]!] as const;
  const torso = [
    middleOf(lineOf(Joints.shoulders)),
    middleOf(lineOf(Joints.hips)),
  ] as const;
  const limbs = [...Joints.arms, ...Joints.legs].flatMap(([a, b, c]) => [
    lineOf([a, b]),
    lineOf([b, c]),
  ]);
  return [
    { line: torso, half: doll.torso * doll.long },
    ...limbs.map((line) => ({ line, half: doll.limbs * doll.long })),
  ];
}

/** What is found in a photo of dolls. The first is in front. */
export function foundIn(
  dolls: readonly Doll[],
  { width, height }: { readonly width: number; readonly height: number },
): FoundPeople {
  const people = new Uint8Array(width * height).fill(255);
  const parts = new Uint8Array(width * height * PhotoParts.length);
  const all = dolls.map(sticksOf);
  for (let at = 0; at < width * height; at++) {
    const [column, row] = [at % width, Math.floor(at / width)];
    const place = [(column + 0.5) / height, (row + 0.5) / height] as const;
    const whose = all.findIndex((sticks) =>
      sticks.some(({ line, half }) => awayFrom(place, line) < half),
    );
    if (whose >= 0) people[at] = whose;
    const part = whose >= 0 ? "clothes" : "backdrop";
    parts[PhotoParts.indexOf(part) * width * height + at] = Full;
  }
  return {
    ...{ width, height, people, parts, count: dolls.length },
    ...{ outlines: [], faces: [], bodies: [] },
  };
}

/** Sees the joints of the doll in the middle, if that is upright enough. */
export const lookAtBody =
  (dolls: readonly Doll[], shown = 1): BodyLook<never, never> =>
  ({ x, y, side, turn }) =>
    Effect.sync(() => {
      const away = (doll: Doll) => {
        const [right, down] = jointsOf(doll)[Joints.middle]!;
        return Math.hypot(right - x, down - y);
      };
      const nearest = dolls.toSorted((a, b) => away(a) - away(b))[0];
      const isUpright = nearest && Math.cos(nearest.turn - turn) > 0.6;
      const [cos, sin] = [Math.cos(-turn), Math.sin(-turn)];
      const joints = nearest ? jointsOf(nearest) : [];
      return {
        score: isUpright ? 0.9 : 0.1,
        shown: joints.map(() => shown),
        points: joints.map(([a, b]): Place => {
          const [right, down] = [a - x, b - y];
          return [
            (right * cos - down * sin) / side + 0.5,
            (right * sin + down * cos) / side + 0.5,
          ];
        }),
      };
    });

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

export const anyDoll: fc.Arbitrary<Doll> = fc.record({
  ...{ x: number(0.7, 0.8), y: number(0.35, 0.45), turn: number(-3, 3) },
  ...{ long: number(0.12, 0.17), torso: number(0.25, 0.32) },
  limbs: number(0.06, 0.09),
});
