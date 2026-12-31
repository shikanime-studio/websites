import type { PhotoPart } from "@shikanime-studio/images/people";
import type { FaceLook, Place } from "../internal/find/faces";
import type { Look, Size } from "../internal/find/part-map";
import { PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";

/** Photos of simple figures, of which it is known what is where. */

/** Someone upright. Lengths are fractions of the height of the photo. */
export interface Figure {
  /** The middle of the face. */
  readonly x: number;
  readonly y: number;
  /** The size of the head. */
  readonly head: number;
}

/** What is at a place, and whose it is. */
export function partAt(
  figures: readonly Figure[],
  photo: Size,
  across: number,
  down: number,
): { part: PhotoPart; figure: number | null } {
  const aspect = photo.width / photo.height;
  for (const [figure, { x, y, head }] of figures.entries()) {
    const [right, below] = [
      Math.abs(across * aspect - x) / head,
      (down - y) / head,
    ];
    if (Math.hypot(right, below) < 0.5) return { part: "face", figure };
    if (Math.hypot(right, below + 0.2) < 0.7) return { part: "hair", figure };
    if (right < 0.3 && below > 0 && below < 0.8)
      return { part: "body", figure };
    if (right < 1 && below >= 0.8 && below < 4) {
      return { part: "clothes", figure };
    }
  }
  return { part: "backdrop", figure: null };
}

const Side = 128;

/** Sees what is at the middle of each cell. */
export const lookAt =
  (figures: readonly Figure[], photo: Size): Look<never, never> =>
  (area) =>
    Effect.sync(() => {
      const shares = new Float32Array(Side * Side * PhotoParts.length);
      for (let at = 0; at < Side * Side; at++) {
        const across = area.left + (((at % Side) + 0.5) / Side) * area.width;
        const row = Math.floor(at / Side);
        const down = area.top + ((row + 0.5) / Side) * area.height;
        const { part } = partAt(figures, photo, across, down);
        shares[PhotoParts.indexOf(part) * Side * Side + at] = 1;
      }
      return { width: Side, height: Side, shares };
    });

/** As many as MediaPipe tells of a face. */
export const FacePointCount = 478;

/** An open eye: both lids, the crease above, and the sides of the iris. */
const eyeMarks = (
  middle: number,
  out: number,
  [upper, lower, crease, iris]: ReadonlyArray<readonly number[]>,
): Array<readonly [number, Place]> => {
  const line = (points: readonly number[], away: number) =>
    points.map((point, index): readonly [number, Place] => {
      const share = (index + 1) / (points.length + 1);
      const across = middle + out * 0.075 * (1 - 2 * share);
      return [point, [across, -0.1 + away * Math.sin(share * Math.PI)]];
    });
  const [right, top, left, bottom] = iris!;
  return [
    ...[...line(upper!, -0.03), ...line(lower!, 0.02), ...line(crease!, -0.06)],
    // Not on a point of a lid, where it would take rounding to tell its side.
    [right!, [middle + 0.031, -0.099]],
    [top!, [middle + 0.002, -0.127]],
    [left!, [middle - 0.027, -0.099]],
    [bottom!, [middle + 0.002, -0.071]],
  ];
};

/** Those that say how a face is turned, how large it is, and where it looks. */
const Marks = new Map<number, Place>([
  ...eyeMarks(-0.175, -1, [
    [246, 161, 160, 159, 158, 157, 173],
    [7, 163, 144, 145, 153, 154, 155],
    [113, 225, 224, 223, 222, 221],
    [469, 470, 471, 472],
  ]),
  ...eyeMarks(0.175, 1, [
    [466, 388, 387, 386, 385, 384, 398],
    [249, 390, 373, 374, 380, 381, 382],
    [342, 445, 444, 443, 442, 441],
    [474, 475, 476, 477],
  ]),
  [33, [-0.25, -0.1]],
  [133, [-0.1, -0.1]],
  [362, [0.1, -0.1]],
  [263, [0.25, -0.1]],
  [10, [0, -0.45]],
  [152, [0, 0.45]],
]);

/** Where a point of an upright face is from its middle, in sizes of a head. */
const markOf = (index: number): Place => {
  const turn = index * 2.4;
  const away = 0.42 * Math.sqrt((index % 100) / 100);
  return (
    Marks.get(index) ?? [Math.cos(turn) * away, Math.sin(turn) * away * 0.9]
  );
};

/** Where the points of a figure are, in heights of the photo. */
export const facePlaces = (
  { x, y, head }: Figure,
  turn: number,
): readonly Place[] =>
  Array.from({ length: FacePointCount }, (_, index) => {
    const [across, down] = markOf(index);
    const [cos, sin] = [Math.cos(turn) * head, Math.sin(turn) * head];
    return [x + across * cos - down * sin, y + across * sin + down * cos];
  });

/** Sees the points of the face in the middle, if that is upright enough. */
export const lookAtFace =
  (figures: readonly Figure[], turn = 0): FaceLook<never, never> =>
  (area) =>
    Effect.sync(() => {
      const figure = figures.find(
        ({ x, y, head }) => Math.hypot(x - area.x, y - area.y) < head / 2,
      );
      const isUpright = Math.cos(turn - area.turn) > 0.6;
      const [cos, sin] = [Math.cos(-area.turn), Math.sin(-area.turn)];
      const places = facePlaces(figure ?? { x: 0, y: 0, head: 0 }, turn);
      return {
        score: figure && isUpright ? 0.9 : 0.1,
        points: places.map(([x, y]): Place => {
          const [right, below] = [x - area.x, y - area.y];
          return [
            (right * cos - below * sin) / area.side + 0.5,
            (right * sin + below * cos) / area.side + 0.5,
          ];
        }),
      };
    });

/** Up to four figures of different sizes, side by side. */
export const scene = fc
  .record({
    height: fc.integer({ min: 200, max: 400 }),
    aspect: fc.double({ min: 0.8, max: 1.8, noNaN: true }),
    heads: fc.array(
      fc.record({
        size: fc.double({ min: 0.6, max: 1, noNaN: true }),
        y: fc.double({ min: 0.2, max: 0.5, noNaN: true }),
      }),
      { maxLength: 4 },
    ),
  })
  .map(({ height, aspect, heads }) => {
    const room = aspect / Math.max(1, heads.length);
    return {
      photo: { width: Math.round(height * aspect), height },
      figures: heads.map(({ size, y }, index): Figure => ({
        ...{ x: room * (index + 0.5), y },
        head: Math.min(0.25, room / 2.6) * size,
      })),
    };
  });
