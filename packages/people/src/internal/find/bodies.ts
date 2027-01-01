import type {
  Body,
  BodyPart,
  Face,
  FoundPeople,
  Section,
} from "@shikanime-studio/images/people";
import type { FaceArea, Place } from "./faces";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import { placeIn, Turns } from "./faces";

/**
 * Finds how wide the bodies of people are at some places. Something else tells
 * where the joints are of one person in the middle of a square. From the lines
 * between those, the map of who is where says how far a body goes to each side.
 */

export interface BodyPoints {
  /** How sure it is that there is someone, up to 1. */
  readonly score: number;
  /** In the order of MediaPipe, as fractions of the area. */
  readonly points: readonly Place[];
  /** How sure it is that each point shows, up to 1. */
  readonly shown: readonly number[];
}

/** Tells the joints of the body in an area. */
export type BodyLook<E, R> = (
  area: FaceArea,
) => Effect.Effect<BodyPoints, E, R>;

/** What is less sure is none. */
const Sure = 0.5;
/** Room around a body, as the model is used to. */
const Room = 1.25;

/** The points that count, by number. First is what is left when seen upright. */
export const Joints = {
  nose: 0,
  shoulders: [12, 11],
  hips: [24, 23],
  arms: [
    [12, 14, 16],
    [11, 13, 15],
  ],
  legs: [
    [24, 26, 28],
    [23, 25, 27],
  ],
  /** Between the hips, and as far from there as the whole body reaches. */
  middle: 33,
  reach: 34,
} as const;

/** Where the torso is measured, from the shoulders down to the hips. */
const AlongTorso = { shoulders: 0.06, waist: 0.62, hips: 1.06 };
/** Where a limb is measured, from one joint to the next. */
const AlongLimb = [0.2, 0.5, 0.8];
/** Half the width of the upper and lower limbs, for their length. */
const LimbWidths = { arms: [0.14, 0.12], legs: [0.17, 0.13] } as const;
/** A limb that is shorter than this, for the torso, points at the camera. */
const ShortestLimb = 0.15;

/**
 * How much wider than usual a body can be. What is further is an arm beside it or
 * someone else, and then the usual width has to do.
 */
export const Widest = 1.6;
/** How finely the sides are looked for. */
const Steps = 48;

const between = (a: Place, b: Place, part: number): Place => [
  a[0] + (b[0] - a[0]) * part,
  a[1] + (b[1] - a[1]) * part,
];
const apart = (a: Place, b: Place) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Whether a place, in heights of the photo, is on a person. */
type IsOn = (place: Place) => boolean;
type Line = readonly [Place, Place];

/** Both sides of a body beside a place on a line, if that is on the body. */
export function sidesAt(
  [from, to]: Line,
  along: number,
  usual: number,
  isOn: IsOn,
): Line | null {
  const at = between(from, to, along);
  const length = apart(from, to);
  if (length === 0 || !isOn(at)) return null;
  // To the right of someone upright, as one sees them.
  const right: Place = [(to[1] - from[1]) / length, (from[0] - to[0]) / length];
  const beside = (far: number): Place => [
    at[0] + right[0] * far,
    at[1] + right[1] * far,
  ];
  const sideOf = (way: number): Place => {
    for (let step = 1; step <= Steps; step++) {
      const place = beside(((way * step) / Steps) * Widest * usual);
      if (!isOn(place)) return place;
    }
    return beside(way * usual);
  };
  return [sideOf(-1), sideOf(1)];
}

/** Where a body is measured: along which line, and how wide it is there. */
interface Measure {
  readonly part: BodyPart;
  readonly line: Line;
  readonly along: number;
  /** Half the usual width. */
  readonly usual: number;
}

/** What of a body can be measured, by its joints in heights of the photo. */
function measuresOf(
  joints: readonly Place[],
  shown: readonly number[],
): readonly Measure[] {
  const lineOf = (from: number, to: number): Line | null => {
    const [a, b] = [joints[from], joints[to]];
    const isSure = Math.min(shown[from] ?? 0, shown[to] ?? 0) > Sure;
    return a && b && isSure ? [a, b] : null;
  };
  const shoulders = lineOf(...Joints.shoulders);
  const hips = lineOf(...Joints.hips);
  if (!shoulders || !hips) return [];
  const torso: Line = [between(...shoulders, 0.5), between(...hips, 0.5)];
  const long = apart(...torso);
  // The joints of someone seen from the side are close, and the body is not thin.
  const usual = {
    shoulders: Math.max(apart(...shoulders) * 0.62, long * 0.3),
    waist: Math.max((apart(...shoulders) + apart(...hips)) / 4, long * 0.22),
    hips: Math.max(apart(...hips) * 0.85, long * 0.28),
  };
  const ofTorso = (["shoulders", "waist", "hips"] as const).map((part) => ({
    ...{ part, line: torso, along: AlongTorso[part], usual: usual[part] },
  }));
  const ofLimbs = (["arms", "legs"] as const).flatMap((part) =>
    Joints[part].flatMap(([first, second, third]) =>
      [lineOf(first, second), lineOf(second, third)].flatMap((line, index) => {
        if (!line || apart(...line) < ShortestLimb * long) return [];
        const half = LimbWidths[part][index === 0 ? 0 : 1] * apart(...line);
        return AlongLimb.map((along) => ({ part, line, along, usual: half }));
      }),
    ),
  );
  return [...ofTorso, ...ofLimbs];
}

/** The square around someone, if any of them is there. */
export function areaOf(
  { width, height }: FoundPeople,
  isTheirs: (at: number) => boolean,
): FaceArea | null {
  let [left, right, top, bottom] = [width, -1, height, -1];
  for (let at = 0; at < width * height; at++) {
    if (!isTheirs(at)) continue;
    const [x, y] = [at % width, Math.floor(at / width)];
    [left, right] = [Math.min(left, x), Math.max(right, x)];
    [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
  }
  if (right < 0) return null;
  return {
    x: (left + right + 1) / 2 / height,
    y: (top + bottom + 1) / 2 / height,
    side: (Math.max(right - left, bottom - top) + 1) * (Room / height),
    turn: 0,
  };
}

/** How far the nose may be from where the face has it, for the face's length. */
const NoseOff = 0.6;

/**
 * Whether a body is that of a face. Where only a face shows, the model of bodies
 * takes it for a whole one: small, lying, or with its head somewhere else.
 */
function isOf(face: Face, joints: readonly Place[], aspect: number): boolean {
  const inHeights = ([x, y]: Place): Place => [x * aspect, y];
  const nose = joints[Joints.nose];
  const [shoulder, otherShoulder] = [
    joints[Joints.shoulders[0]],
    joints[Joints.shoulders[1]],
  ];
  const [hip, otherHip] = [joints[Joints.hips[0]], joints[Joints.hips[1]]];
  if (!nose || !shoulder || !otherShoulder || !hip || !otherHip) return false;
  const [top, chin] = [inHeights(face.forehead), inHeights(face.chin)];
  const long = apart(top, chin);
  const from = between(shoulder, otherShoulder, 0.5);
  const to = between(hip, otherHip, 0.5);
  // How far down it goes, as the face is held.
  const down =
    ((to[0] - from[0]) * (chin[0] - top[0]) +
      (to[1] - from[1]) * (chin[1] - top[1])) /
    long;
  return (
    apart(inHeights(between(...face.nose, 0.5)), nose) < NoseOff * long &&
    apart(from, to) > long &&
    down > 0
  );
}

interface FoundJoints {
  /** In heights of the photo. */
  readonly joints: readonly Place[];
  readonly shown: readonly number[];
}

/** The joints of the body in an area, whichever way up it is. */
const jointsIn = Effect.fnUntraced(function* <E, R>(
  rough: FaceArea,
  look: BodyLook<E, R>,
  isTheirs: (joints: readonly Place[]) => boolean,
): Effect.fn.Return<FoundJoints | null, E, R> {
  const lookIn = Effect.fnUntraced(function* (area: FaceArea) {
    const { score, points, shown } = yield* look(area);
    const joints = points.map((point) => placeIn(area, point));
    return score >= Sure && isTheirs(joints) ? { joints, shown } : null;
  });
  for (const turn of Turns) {
    const first = yield* lookIn({ ...rough, turn });
    const middle = first?.joints[Joints.middle];
    const reach = first?.joints[Joints.reach];
    if (!middle || !reach || apart(middle, reach) === 0) continue;
    // Once more, in the middle and upright, as the model knows bodies best.
    const closer = yield* lookIn({
      ...{ x: middle[0], y: middle[1] },
      side: 2 * apart(middle, reach) * Room,
      turn: Math.atan2(reach[0] - middle[0], middle[1] - reach[1]),
    });
    return closer ?? first;
  }
  return null;
});

/** The bodies of the people who were found in a photo. */
export const findBodies = Effect.fnUntraced(function* <E, R>(
  found: FoundPeople,
  look: BodyLook<E, R>,
): Effect.fn.Return<readonly Body[], E, R> {
  const { width, height, count, people, parts } = found;
  const aspect = width / height;
  const backdrop = PhotoParts.indexOf("backdrop") * width * height;
  const bodies: Body[] = [];
  for (let person = 0; person < count; person++) {
    const isTheirs = (at: number) =>
      people[at] === person && (parts[backdrop + at] ?? Full) < Full / 2;
    const isOn: IsOn = ([x, y]) => {
      const [column, row] = [Math.floor(x * height), Math.floor(y * height)];
      const isInside =
        column >= 0 && column < width && row >= 0 && row < height;
      return isInside && isTheirs(row * width + column);
    };
    const rough = areaOf(found, isTheirs);
    const face = found.faces.find((one) => one.person === person);
    const body =
      rough &&
      (yield* jointsIn(
        rough,
        look,
        (joints) => !face || isOf(face, joints, aspect),
      ));
    if (!body) continue;
    const sections = measuresOf(body.joints, body.shown).flatMap(
      ({ part, line, along, usual }): Section[] => {
        const sides = sidesAt(line, along, usual, isOn);
        if (!sides) return [];
        const [[leftX, leftY], [rightX, rightY]] = sides;
        return [
          {
            part,
            sides: [
              [leftX / aspect, leftY],
              [rightX / aspect, rightY],
            ],
          },
        ];
      },
    );
    if (sections.length > 0) bodies.push({ person, sections });
  }
  return bodies;
});
