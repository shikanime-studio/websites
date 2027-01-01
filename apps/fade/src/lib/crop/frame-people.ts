import type {
  CropParams,
  FoundPeople,
  LensCorrection,
  Size,
} from "@shikanime-studio/images";
import type { Sides } from "./crop";
import { frameCrop, PhotoParts, unbend } from "@shikanime-studio/images";
import { fitRatio } from "./crop";

/** Where the people in a photo are, and a crop that suits them. */

/** How much of them is to fill the photo. */
export const Closenesses = ["all", "body", "half", "face"] as const;
export type Closeness = (typeof Closenesses)[number];

/** A part of the photo, as fractions of it once it is turned. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
type Point = readonly [number, number];

export interface FrameLimits {
  /** Who is smaller than so much of the largest person only walks by. */
  readonly leastPerson: number;
  /** Around the people, as a part of the longer side of what they take. */
  readonly air: number;
  /** What is left of each side at least, or too few pixels would be. */
  readonly leastSide: number;
}

const Whole: Box = { left: 0, top: 0, right: 1, bottom: 1 };
const NoSides: Sides = { left: 0, top: 0, right: 0, bottom: 0 };

/** How many places of the map are looked at along each side. */
const Places = 128;
/** What sticks out further than all but so much of someone is a mistake. */
const Stray = 0.004;
/** Of the room over and under people, so much goes over their heads. */
const Headroom = 0.4;

/** In heights of the face, from the forehead to the chin. */
const Reach = {
  half: { above: 0.7, below: 3, beside: 1.7 },
  face: { above: 0.7, below: 0.8, beside: 1 },
} as const;

const around = (a: Box, b: Box): Box => ({
  ...{ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top) },
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
});

/**
 * From a place in the photo as it was taken to one in it once its lens is
 * corrected, and it is turned and straightened.
 */
export function intoFrame(
  photo: Size,
  turned: CropParams,
  lens?: LensCorrection,
) {
  const { x, y, center } = frameCrop(photo, { ...turned, ...NoSides });
  const scale = x[0] * y[1] - x[1] * y[0];
  return (taken: Point): Point => {
    const [across, down] = lens ? unbend(lens, taken) : taken;
    const [u, v] = [across - center[0], down - center[1]];
    return [
      0.5 + (u * y[1] - v * x[1]) / scale,
      0.5 + (v * x[0] - u * y[0]) / scale,
    ];
  };
}

/** The places of each person, as fractions of the photo. */
function placesOf(found: FoundPeople): readonly Point[][] {
  const { width, height, people, parts, count } = found;
  const places = Array.from({ length: count }, (): Point[] => []);
  const backdrop = PhotoParts.indexOf("backdrop") * people.length;
  const every = (side: number) => Math.max(1, Math.floor(side / Places));
  const [nextX, nextY] = [every(width), every(height)];
  for (let y = 0; y < height; y += nextY) {
    for (let x = 0; x < width; x += nextX) {
      const at = y * width + x;
      if (parts[backdrop + at]! > 127) continue;
      places[people[at]!]?.push([(x + 0.5) / width, (y + 0.5) / height]);
    }
  }
  return places;
}

/** All that someone takes, but for a few places that are far from the rest. */
function bodyOf(places: readonly Point[]): Box {
  const along = (axis: 0 | 1) => {
    const all = places.map((place) => place[axis]).sort((a, b) => a - b);
    const stray = Math.floor(all.length * Stray);
    return [all[stray]!, all[all.length - 1 - stray]!] as const;
  };
  const [[left, right], [top, bottom]] = [along(0), along(1)];
  return { left, top, right, bottom };
}

interface Person {
  /** How many places of the map they take. */
  readonly much: number;
  readonly body: Box;
  /** Where the forehead and the chin are, for whom it shows. */
  readonly face: readonly [Point, Point] | null;
}

/** Those the photo is of, in the frame that it has once it is turned. */
function peopleIn(
  found: FoundPeople,
  into: (place: Point) => Point,
  leastPerson: number,
): Person[] {
  const places = placesOf(found);
  const most = Math.max(0, ...places.map(({ length }) => length));
  return places.flatMap((of, person) => {
    if (of.length === 0 || of.length < most * leastPerson) return [];
    const face = found.faces.find((one) => one.person === person);
    return {
      much: of.length,
      body: bodyOf(of.map(into)),
      face: face ? ([into(face.forehead), into(face.chin)] as const) : null,
    };
  });
}

/** What of someone is to be seen. All of them when their face doesn't show. */
function shownOf({ body, face }: Person, close: Closeness, shape: number): Box {
  if (close === "all" || close === "body" || !face) return body;
  const [forehead, chin] = face;
  const { above, below, beside } = Reach[close];
  // Across it is counted in widths, and a face is measured in heights.
  const long = Math.hypot(
    (chin[0] - forehead[0]) * shape,
    chin[1] - forehead[1],
  );
  const [x, top, bottom] = [
    (forehead[0] + chin[0]) / 2,
    Math.min(forehead[1], chin[1]),
    Math.max(forehead[1], chin[1]),
  ];
  return {
    left: x - (beside * long) / shape,
    top: top - above * long,
    right: x + (beside * long) / shape,
    bottom: bottom + below * long,
  };
}

/** What has to be in the photo at least: the face, or all of who has none. */
const coreOf = ({ body, face }: Person): Box =>
  face
    ? {
        left: Math.min(face[0][0], face[1][0]),
        top: Math.min(face[0][1], face[1][1]),
        right: Math.max(face[0][0], face[1][0]),
        bottom: Math.max(face[0][1], face[1][1]),
      }
    : body;

/**
 * Those whose faces fit in a crop of this size together. It goes by the largest:
 * between two people who stand far apart there would be nobody.
 */
function fitting(people: readonly Person[], [width, height]: Point): Person[] {
  const kept: Person[] = [];
  let all: Box | undefined;
  for (const person of [...people].sort((a, b) => b.much - a.much)) {
    const box = all ? around(all, coreOf(person)) : coreOf(person);
    const fits = box.right - box.left < width && box.bottom - box.top < height;
    if (kept.length > 0 && !fits) continue;
    kept.push(person);
    all = box;
  }
  return kept;
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

const withAir = (
  { left, top, right, bottom }: Box,
  air: number,
  shape: number,
) => {
  const more = air * Math.max((right - left) * shape, bottom - top);
  return {
    left: clamp(left - more / shape, 0, 1),
    top: clamp(top - more, 0, 1),
    right: clamp(right + more / shape, 0, 1),
    bottom: clamp(bottom + more, 0, 1),
  };
};

/** How large the crop is: all of the box if it can be, and the right shape. */
function sizeFor(box: Box, ratio: number | null, leastSide: number): Point {
  let width = Math.max(box.right - box.left, leastSide);
  let height = Math.max(box.bottom - box.top, leastSide);
  if (ratio === null) return [Math.min(1, width), Math.min(1, height)];
  if (width < height * ratio) width = height * ratio;
  else height = width / ratio;
  const fits = Math.min(1, 1 / width, 1 / height);
  return [width * fits, height * fits];
}

/** Moves a start so that what matters is between it and its end. */
const holding = (start: number, long: number, from: number, to: number) =>
  to - from < long ? clamp(start, to - long, from) : start;

/**
 * Puts a crop of this size around a box, with the core in it. What has no room
 * is cut below.
 */
function frameBox(box: Box, core: Box, [width, height]: Point): Sides {
  const middle = (box.left + box.right - width) / 2;
  const held = holding(middle, width, core.left, core.right);
  const left = clamp(held, 0, 1 - width);
  const over = Math.max(0, height - (box.bottom - box.top)) * Headroom;
  const top = clamp(box.top - over, 0, 1 - height);
  return {
    ...{ left, top },
    right: Math.max(0, 1 - width - left),
    bottom: Math.max(0, 1 - height - top),
  };
}

export interface Framed {
  /** What is known of who is where, if someone looked. */
  readonly people: FoundPeople | null;
  /** How large the photo is before it is turned. */
  readonly photo: Size;
  /** What its lens did, where that is undone. */
  readonly lens?: LensCorrection | undefined;
  /** How it is turned, and what is cut off by now. */
  readonly crop: CropParams;
  readonly close: Closeness;
  /** How many times wider than tall, counted in fractions of the frame. */
  readonly ratio: number | null;
}

/** What to cut off, so that the people fill the rest as is wanted. */
export function framePeople(
  { people, photo, lens, crop, close, ratio }: Framed,
  { leastPerson, air, leastSide }: FrameLimits,
): Sides {
  const { left, top, right, bottom } = crop;
  const { size } = frameCrop(photo, { ...crop, ...NoSides });
  const shape = size.width / size.height;
  const largest = sizeFor(Whole, ratio, leastSide);
  const found = people
    ? peopleIn(people, intoFrame(photo, crop, lens), leastPerson)
    : [];
  const shown = fitting(found, largest);
  const boxes = shown.map((person) => shownOf(person, close, shape));
  const [first, ...others] = boxes;
  // Without anyone to go by, it stays around the middle of what it was.
  if (!first) {
    if (ratio === null && close === "all") return NoSides;
    const sides = { left, top, right, bottom };
    return ratio === null ? sides : fitRatio(sides, ratio);
  }
  const box = withAir(others.reduce(around, first), air, shape);
  const isAll = close === "all";
  const core = shown.map(coreOf).reduce(around);
  return frameBox(box, core, isAll ? largest : sizeFor(box, ratio, leastSide));
}
