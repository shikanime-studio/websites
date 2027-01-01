import type { FoundPeople } from "@shikanime-studio/images/people";
import type { PartGrids, Size } from "./part-map";
import type { Region } from "./regions";
import { PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import { featuresOfFace, neckOf, outlinesOfFace } from "./outlines";
import { regionsOf } from "./regions";

/**
 * Finds where eyes, lips and the like are, in the faces that a map of parts
 * shows. Whatever knows the points of a face needs it upright and in the middle,
 * so each is looked at roughly first, and then the way it is turned.
 */

/** A square of the photo. Lengths are in heights of it. */
export interface FaceArea {
  /** Its middle. */
  readonly x: number;
  readonly y: number;
  readonly side: number;
  /** How far it is turned, clockwise, in radians. */
  readonly turn: number;
}

/** A place, across and down. */
export type Place = readonly [number, number];

export interface FacePoints {
  /** How sure it is that there is a face, up to 1. */
  readonly score: number;
  /** In the order of MediaPipe, as fractions of the area. */
  readonly points: readonly Place[];
}

/** Tells the points of a face in an area. */
export type FaceLook<E, R> = (
  area: FaceArea,
) => Effect.Effect<FacePoints, E, R>;

/** The most faces that are looked at. */
export const MostFaces = 12;
/** What is smaller, in cells, has no eyes to speak of. */
const Smallest = 40;
/** Room around a face, as the model is used to. */
const Room = 1.5;
/** A face that is less sure is none, such as the back of a head. */
const Sure = 0.5;
/** Upright first, then lying on either side, then upside down. */
export const Turns = [0, Math.PI / 2, -Math.PI / 2, Math.PI];

/** The outer corners of the eyes, as they are in the photo from left to right. */
const EyeCorners = { left: 33, right: 263 };

/** Where a place of an area is, in heights of the photo. */
export function placeIn(
  { x, y, side, turn }: FaceArea,
  [across, down]: Place,
): Place {
  const [right, below] = [(across - 0.5) * side, (down - 0.5) * side];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [x + right * cos - below * sin, y + right * sin + below * cos];
}

const extentOf = (values: readonly number[]) => {
  const [least, most] = [Math.min(...values), Math.max(...values)];
  return { middle: (least + most) / 2, length: most - least };
};

/** The area around places, with some room, turned as they are. */
export function areaAround(
  places: readonly Place[],
  turn: number,
  room: number,
): FaceArea {
  // As they are when the face is turned back.
  const upright = { x: 0, y: 0, side: 1, turn: -turn };
  const turned = places.map(([x, y]) => placeIn(upright, [x + 0.5, y + 0.5]));
  const across = extentOf(turned.map(([x]) => x));
  const down = extentOf(turned.map(([, y]) => y));
  const [x, y] = placeIn({ ...upright, turn }, [
    across.middle + 0.5,
    down.middle + 0.5,
  ]);
  return { x, y, turn, side: Math.max(across.length, down.length) * room };
}

/** The area around a face of which the points are known, turned as it is. */
export function areaOfFace(places: readonly Place[]): FaceArea {
  const [left, right] = [places[EyeCorners.left]!, places[EyeCorners.right]!];
  const turn = Math.atan2(right[1] - left[1], right[0] - left[0]);
  return areaAround(places, turn, Room);
}

/** The area around a region of a map. */
function areaOfRegion(region: Region, { height }: Size): FaceArea {
  const { left, right, top, bottom } = region;
  return {
    x: (left + right + 1) / 2 / height,
    y: (top + bottom + 1) / 2 / height,
    side: (Math.max(right - left, bottom - top) + 1) * (Room / height),
    turn: 0,
  };
}

/** What is known of the faces in a photo. */
export type KnownFaces = Pick<FoundPeople, "outlines" | "faces">;

/** Whether skin of a body is at a place, in heights of the photo. */
const skinIn = ({ width, height, shares }: PartGrids) => {
  const body = PhotoParts.indexOf("body") * width * height;
  return ([x, y]: Place): boolean => {
    const [across, down] = [Math.floor(x * height), Math.floor(y * height)];
    const isInside =
      across >= 0 && across < width && down >= 0 && down < height;
    return isInside && shares[body + down * width + across]! > 0.5;
  };
};

/** What the points of a face tell, in heights of the photo. */
function knownOf(
  map: PartGrids,
  places: readonly Place[],
  person: number,
): KnownFaces {
  const aspect = map.width / map.height;
  return {
    outlines: [
      ...outlinesOfFace(places, person, aspect),
      ...neckOf(places, person, aspect, skinIn(map)),
    ],
    faces: [featuresOfFace(places, person, aspect)],
  };
}

/** Every face of a map, of which it is known whose it is. */
export const findFaces = Effect.fnUntraced(function* <E, R>(
  map: PartGrids,
  people: Uint8Array,
  look: FaceLook<E, R>,
): Effect.fn.Return<KnownFaces, E, R> {
  const { width, height, shares } = map;
  const start = PhotoParts.indexOf("face") * width * height;
  const isFace = (at: number) => shares[start + at]! > 0.5;
  const { regions } = regionsOf(isFace, width, width * height);
  const heads = regions
    .filter(({ size }) => size >= Smallest)
    .sort((a, b) => b.size - a.size)
    .slice(0, MostFaces);
  const known: FaceArea[] = [];
  const found: KnownFaces[] = [];
  for (const region of heads) {
    const rough = areaOfRegion(region, map);
    // A strand of hair can part a face in two.
    const isSeen = known.some(
      ({ x, y, side }) =>
        Math.hypot(x - rough.x, y - rough.y) < side / Room / 2,
    );
    if (isSeen) continue;
    for (const turn of Turns) {
      const area = { ...rough, turn };
      const first = yield* look(area);
      if (first.score < Sure) continue;
      const closer = areaOfFace(
        first.points.map((point) => placeIn(area, point)),
      );
      if (closer.side <= 0) break;
      const { score, points } = yield* look(closer);
      if (score < Sure) break;
      known.push(closer);
      const [x, y] = region.middle;
      const person = people[Math.round(y) * width + Math.round(x)]!;
      const places = points.map((point) => placeIn(closer, point));
      found.push(knownOf(map, places, person));
      break;
    }
  }
  return {
    outlines: found.flatMap(({ outlines }) => outlines),
    faces: found.flatMap(({ faces }) => faces),
  };
});
