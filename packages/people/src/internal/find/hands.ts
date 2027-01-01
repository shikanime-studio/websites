import type {
  FoundPeople,
  HandPart,
  Outline,
} from "@shikanime-studio/images/people";
import type { FaceArea, Place } from "./faces";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import { areaOf } from "./bodies";
import { areaAround, placeIn } from "./faces";
import { regionsOf } from "./regions";

/**
 * Finds the hands of people, and the nails on them. Something else tells where
 * palms are in a square, and where the joints are of one hand that is upright in
 * the middle. All of a hand is as wide around its joints as most hands are.
 */

/** Where a palm is, in fractions of the area that was looked at. */
export interface Palm {
  /** How sure it is that there is one, up to 1. */
  readonly score: number;
  readonly middle: Place;
  readonly side: number;
  readonly wrist: Place;
  /** That of the middle finger. */
  readonly knuckle: Place;
}

/** Tells the palms in an area. */
export type PalmLook<E, R> = (
  area: FaceArea,
) => Effect.Effect<readonly Palm[], E, R>;

export interface HandPoints {
  /** How sure it is that there is a hand, up to 1. */
  readonly score: number;
  readonly isRight: boolean;
  /** In the order of MediaPipe, as fractions of the area. */
  readonly points: readonly Place[];
}

/** Tells the joints of the hand in an area. */
export type HandLook<E, R> = (
  area: FaceArea,
) => Effect.Effect<HandPoints, E, R>;

/** What is less sure is none. */
const Sure = 0.5;
/** The most hands that are looked at, and areas of skin that may have some. */
export const MostHands = 16;
export const MostAreas = 12;
/** Skin that is smaller, in cells, has no hand to speak of. */
const Smallest = 40;
/** Room around skin, as the model of palms is used to. */
const RoomOfSkin = 2;
/** From a palm to all of its hand: how much larger, and how far to the fingers. */
const RoomOfPalm = 2.6;
const AheadOfPalm = 0.5;
/** Room around a hand of which the joints are known. */
const RoomOfHand = 1.5;
/** Nearer than so much of a palm, it is the same hand seen from elsewhere. */
const Same = 0.4;
/** So many of its joints have to be on bare skin. Others are in a glove. */
const LeastSkin = 0.4;

const Wrist = 0;
const Knuckles = { index: 5, middle: 9, little: 17 } as const;
/** A palm is so much longer than it is wide at its knuckles. */
const PalmLength = 1.2;

/** Half the width of a hand around each of its joints, for the palm's length. */
const Around = [
  ...[0.21, 0.19, 0.165, 0.145, 0.125],
  ...[0.14, 0.12, 0.11, 0.1],
  ...[0.14, 0.12, 0.11, 0.1],
  ...[0.135, 0.115, 0.1, 0.095],
  ...[0.12, 0.105, 0.095, 0.085],
] as const;
/** The joints of each finger, and how wide half of its nail is. */
const Fingers = [
  { joints: [1, 2, 3, 4], nail: 0.085 },
  { joints: [5, 6, 7, 8], nail: 0.07 },
  { joints: [9, 10, 11, 12], nail: 0.07 },
  { joints: [13, 14, 15, 16], nail: 0.07 },
  { joints: [17, 18, 19, 20], nail: 0.057 },
] as const;
const PalmJoints = [0, 1, 5, 9, 13, 17] as const;
/** Half a nail along the last bone, for that bone's length. */
const NailLength = 0.34;
/** A last bone that is shorter than this, for the palm, points at the camera. */
const ShortestTip = 0.13;
/** A finger that turns back as much shows its other side. */
const Curled = -0.3;
/** How far the edges fade out, for the palm's length. */
const Soft = { hands: 0.05, nails: 0.025 } as const;

/** So many corners stand for a round end. */
const Corners = 8;
const NailCorners = 16;

const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1]];
const cross = (a: Place, b: Place) => a[0] * b[1] - a[1] * b[0];
const dot = (a: Place, b: Place) => a[0] * b[0] + a[1] * b[1];
const lengthOf = ([x, y]: Place) => Math.hypot(x, y);

const ringOf = (
  corners: number,
  at: (cos: number, sin: number) => Place,
): readonly Place[] =>
  Array.from({ length: corners }, (_, index) => {
    const turn = (index / corners) * 2 * Math.PI;
    return at(Math.cos(turn), Math.sin(turn));
  });

/** One half of the line around some places, which are in order. */
const halfAround = (places: readonly Place[]): readonly Place[] =>
  places
    .reduce<Place[]>((line, place) => {
      const isInside = () => {
        const [before, last] = [line.at(-2), line.at(-1)];
        return (
          before !== undefined &&
          last !== undefined &&
          cross(minus(last, before), minus(place, last)) <= 0
        );
      };
      while (isInside()) line.pop();
      line.push(place);
      return line;
    }, [])
    .slice(0, -1);

/** The shortest line around places, as a string that is pulled tight. */
export function lineAround(places: readonly Place[]): readonly Place[] {
  const sorted = [...places].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return [...halfAround(sorted), ...halfAround([...sorted].reverse())];
}

/** A hand, with its joints in heights of the photo. */
interface Hand {
  readonly joints: readonly Place[];
  readonly isRight: boolean;
  /** From the wrist to the knuckles, also of one that points at the camera. */
  readonly unit: number;
}

function unitOf(joints: readonly Place[]): number {
  const long = lengthOf(minus(joints[Knuckles.middle]!, joints[Wrist]!));
  const wide = lengthOf(
    minus(joints[Knuckles.index]!, joints[Knuckles.little]!),
  );
  return Math.max(long, wide * PalmLength);
}

/** The line around some joints, as wide as the hand is there. */
const shapeAround = ({ joints, unit }: Hand, which: readonly number[]) =>
  lineAround(
    which.flatMap((joint) => {
      const [x, y] = joints[joint]!;
      const wide = Around[joint]! * unit;
      return ringOf(Corners, (cos, sin) => [x + cos * wide, y + sin * wide]);
    }),
  );

/** The palm, and each bone of each finger: a bent one would cross itself. */
const handShapes = (hand: Hand): ReadonlyArray<readonly Place[]> => [
  shapeAround(hand, PalmJoints),
  ...Fingers.flatMap(({ joints: [a, b, c, d] }) => [
    shapeAround(hand, [a, b]),
    shapeAround(hand, [b, c]),
    shapeAround(hand, [c, d]),
  ]),
];

/** Whether the back of a hand shows, and not its palm. */
export function showsBack({ joints, isRight }: Hand): boolean {
  const from = (joint: number) => minus(joints[joint]!, joints[Wrist]!);
  const isClockwise = cross(from(Knuckles.index), from(Knuckles.little)) > 0;
  return isClockwise === isRight;
}

/** The nails that show: those on the back, or of fingers curled into a palm. */
function nailShapes(hand: Hand): ReadonlyArray<readonly Place[]> {
  const { joints, unit } = hand;
  const isBack = showsBack(hand);
  const outwards = minus(joints[Knuckles.index]!, joints[Knuckles.little]!);
  return Fingers.flatMap(({ joints: [first, second, last, tip], nail }) => {
    const bone = minus(joints[tip]!, joints[last]!);
    const long = lengthOf(bone);
    if (long < ShortestTip * unit) return [];
    const along: Place = [bone[0] / long, bone[1] / long];
    // A thumb lies across the palm instead of curling into it.
    const ahead =
      first === 1 ? outwards : minus(joints[second]!, joints[first]!);
    const isCurled = dot(along, ahead) < Curled * lengthOf(ahead);
    if (isCurled === isBack) return [];
    const [x, y] = joints[tip]!;
    const [half, wide] = [NailLength * long, nail * unit];
    return [
      ringOf(NailCorners, (cos, sin) => [
        x + along[0] * half * cos - along[1] * wide * sin,
        y + along[1] * half * cos + along[0] * wide * sin,
      ]),
    ];
  });
}

/** The outlines of a hand, as fractions of the photo. */
function outlinesOf(
  hand: Hand,
  person: number,
  aspect: number,
): readonly Outline[] {
  const toOutline =
    (part: HandPart) =>
    (shape: readonly Place[]): Outline => ({
      ...{ person, part, soft: Math.min(1, Soft[part] * hand.unit) },
      loops: [shape.map(([x, y]): Place => [x / aspect, y])],
    });
  return [
    ...handShapes(hand).map(toOutline("hands")),
    ...nailShapes(hand).map(toOutline("nails")),
  ];
}

/** How far a hand is turned, by its wrist and the knuckle in its middle. */
function turnOf(wrist: Place, knuckle: Place): number {
  const [right, down] = minus(knuckle, wrist);
  return Math.atan2(down, right) + Math.PI / 2;
}

/** The square around all of a hand, turned as that is. */
function areaOfHand({ middle, side, wrist, knuckle }: Palm): FaceArea {
  const turn = turnOf(wrist, knuckle);
  const ahead = AheadOfPalm * side;
  return {
    x: middle[0] + Math.sin(turn) * ahead,
    y: middle[1] - Math.cos(turn) * ahead,
    ...{ side: side * RoomOfPalm, turn },
  };
}

/** What is at each place of the map, in heights of the photo. */
const mapOf = ({ width, height, people, parts }: FoundPeople) => {
  const body = PhotoParts.indexOf("body") * width * height;
  const cellOf = ([x, y]: Place) => {
    const [across, down] = [Math.floor(x * height), Math.floor(y * height)];
    const isInside =
      across >= 0 && across < width && down >= 0 && down < height;
    return isInside ? down * width + across : -1;
  };
  const isSkinAt = (at: number) => at >= 0 && parts[body + at]! > Full / 2;
  return {
    isSkinAt,
    isSkin: (place: Place) => isSkinAt(cellOf(place)),
    personAt: (place: Place) => people[cellOf(place)] ?? 0,
  };
};

/** Where hands can be: all of each person, and closer at each part of skin. */
function areasOf(found: FoundPeople): readonly FaceArea[] {
  const { width, height, count, people, parts } = found;
  const backdrop = PhotoParts.indexOf("backdrop") * width * height;
  const isOn = (person: number) => (at: number) =>
    people[at] === person && parts[backdrop + at]! < Full / 2;
  const persons = Array.from({ length: count }, (_, person) =>
    areaOf(found, isOn(person)),
  ).filter((area) => area !== null);
  const { regions } = regionsOf(mapOf(found).isSkinAt, width, width * height);
  const skin = regions
    .filter(({ size }) => size >= Smallest)
    .sort((a, b) => b.size - a.size)
    .slice(0, MostAreas)
    .map(({ left, right, top, bottom }): FaceArea => ({
      x: (left + right + 1) / 2 / height,
      y: (top + bottom + 1) / 2 / height,
      side: (Math.max(right - left, bottom - top) + 1) * (RoomOfSkin / height),
      turn: 0,
    }));
  return [...persons, ...skin];
}

/** Each palm once, in heights of the photo, the surest first. */
const findPalms = Effect.fnUntraced(function* <E, R>(
  areas: readonly FaceArea[],
  look: PalmLook<E, R>,
): Effect.fn.Return<readonly Palm[], E, R> {
  const found = yield* Effect.forEach(areas, (area) =>
    Effect.map(look(area), (palms) =>
      palms.map(({ score, middle, side, wrist, knuckle }): Palm => ({
        ...{ score, side: side * area.side },
        middle: placeIn(area, middle),
        ...{ wrist: placeIn(area, wrist), knuckle: placeIn(area, knuckle) },
      })),
    ),
  );
  return found
    .flat()
    .sort((a, b) => b.score - a.score)
    .reduce<Palm[]>((kept, palm) => {
      const isKnown = kept.some(
        ({ middle, side }) =>
          lengthOf(minus(middle, palm.middle)) <
          Math.max(side, palm.side) * Same,
      );
      return isKnown ? kept : [...kept, palm];
    }, [])
    .slice(0, MostHands);
});

/** What is seen of a hand, with its joints in heights of the photo. */
type SeenHand = Pick<Hand, "joints" | "isRight">;

/** The joints of a hand, if there is one. */
const lookAtHand = Effect.fnUntraced(function* <E, R>(
  palm: Palm,
  look: HandLook<E, R>,
): Effect.fn.Return<SeenHand | null, E, R> {
  const lookIn = (area: FaceArea) =>
    Effect.map(look(area), ({ score, points, isRight }) =>
      score < Sure
        ? null
        : { isRight, joints: points.map((point) => placeIn(area, point)) },
    );
  const first = yield* lookIn(areaOfHand(palm));
  const [wrist, knuckle] = [
    first?.joints[Wrist],
    first?.joints[Knuckles.middle],
  ];
  if (!first || !wrist || !knuckle) return null;
  // Once more, in the middle: a palm says little of where the fingertips are.
  const turn = turnOf(wrist, knuckle);
  const closer = areaAround(first.joints, turn, RoomOfHand);
  return closer.side > 0 ? ((yield* lookIn(closer)) ?? first) : null;
});

/** What tells where palms are, and what tells the joints of a hand. */
export interface HandLooks<E, R> {
  readonly forPalms: PalmLook<E, R>;
  readonly atHand: HandLook<E, R>;
}

/** The bare hands of the people who were found in a photo, and their nails. */
export const findHands = Effect.fnUntraced(function* <E, R>(
  found: FoundPeople,
  { forPalms, atHand }: HandLooks<E, R>,
): Effect.fn.Return<readonly Outline[], E, R> {
  const { isSkin, personAt } = mapOf(found);
  const palms = yield* findPalms(areasOf(found), forPalms);
  const hands = yield* Effect.forEach(
    palms,
    Effect.fnUntraced(function* (palm) {
      const seen = yield* lookAtHand(palm, atHand);
      if (!seen) return [];
      const { joints } = seen;
      const bare = joints.filter(isSkin);
      if (bare.length < LeastSkin * joints.length) return [];
      const hand: Hand = { ...seen, unit: unitOf(joints) };
      // Where it is skin, or the map tells whose it is only by what is nearest.
      const person = personAt(bare[0]!);
      return outlinesOf(hand, person, found.width / found.height);
    }),
  );
  return hands.flat();
});
