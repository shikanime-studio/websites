import type { FoundPeople, PhotoPart } from "@shikanime-studio/images/people";
import type { Size } from "./internal/find/part-map";
import { coverOfPeople, PhotoParts } from "@shikanime-studio/images/people";

/** A photo in bytes: red, green, blue and one more for each pixel. */
export interface Picture extends Size {
  readonly data: Uint8ClampedArray;
}

/** A round place. All are fractions, `size` is a radius by the height. */
export interface Blemish {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface FindOptions {
  /** Who is in the picture, and what of them is where. */
  readonly people: FoundPeople;
  /** From 0, only what stands out, to 1. */
  readonly sensitivity: number;
  /** Where to look: the skin of people unless it is said, or what they wear. */
  readonly on?: On;
}

/** The largest radius, as part of the height of a face. */
const Largest = 0.03;
/** Radii that are looked for, in pixels: each is this much more than the last. */
const Smallest = 1.5;
const Next = 1.4;
/** Where to look around a spot, in radii, and in how many directions. */
const Around = [2, 2.6] as const;
const Directions = 16;
/** How much darker it is than its surroundings: at the least and at the most. */
const Faint = 0.14;
const Fainter = 0.04;
/** How much the skin around may vary, as parts of its own brightness. */
const Uneven = 0.22;
/** How much of a place has to be what is looked at, of 255. */
const Sure = 200;
/** More would be a skin with freckles, or a pattern. */
const Most = 80;
/** For clothes when no face shows: how tall one is, by the height of the photo. */
const UsualFace = 0.1;

interface Ground {
  readonly parts: readonly PhotoPart[];
  /** Whether a spot can be lighter than what is around it. */
  readonly isLighter: readonly boolean[];
  /** What differs more is something else. Nostrils and pupils are very dark. */
  readonly most: number;
  readonly leastFace: number;
}

/** What spots are looked for on. */
const Grounds = {
  skin: {
    ...{ parts: ["face", "body"], isLighter: [false] },
    ...{ most: 0.5, leastFace: 0 },
  },
  clothes: {
    ...{ parts: ["clothes"], isLighter: [false, true] },
    ...{ most: 1, leastFace: UsualFace },
  },
} as const satisfies Record<string, Ground>;
export type On = keyof typeof Grounds;

/** How tall the faces are, in pixels: the tallest of them. */
function faceHeight(people: FoundPeople, height: number): number {
  const count = people.width * people.height;
  const first = PhotoParts.indexOf("face") * count;
  const tops = new Map<number, readonly [number, number]>();
  for (let at = 0; at < count; at++) {
    if (people.parts[first + at]! < Sure) continue;
    const row = Math.floor(at / people.width);
    const whose = people.people[at]!;
    tops.set(whose, [tops.get(whose)?.[0] ?? row, row]);
  }
  const rows = Array.from(tops.values(), ([top, bottom]) => bottom - top + 1);
  return (Math.max(0, ...rows) / people.height) * height;
}

/**
 * Sums of a value over everything above and to the left of a place: how light it
 * is, or for spots that are lighter how dark.
 */
function sumsOf(
  { width, height, data }: Picture,
  isLighter: boolean,
): Float64Array {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      // Blood takes away green the most, and so does everything dark.
      const green = data[(y * width + x) * 4 + 1]!;
      row += isLighter ? 255 - green : green;
      sums[(y + 1) * (width + 1) + x + 1] =
        sums[y * (width + 1) + x + 1]! + row;
    }
  }
  return sums;
}

interface Found {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly depth: number;
}

type IsGround = (x: number, y: number) => boolean;

/** Whether a pixel of the picture is of these parts of people. */
function groundOf(
  { width, height }: Size,
  people: FoundPeople,
  parts: Ground["parts"],
): IsGround {
  const cover = coverOfPeople(people, { person: null, parts });
  return (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const column = Math.floor(((x + 0.5) / width) * people.width);
    const row = Math.floor(((y + 0.5) / height) * people.height);
    return cover[row * people.width + column]! >= Sure;
  };
}

/** The average of a square around a pixel, which is all on the photo. */
const averageIn =
  (sums: Float64Array, width: number) =>
  (x: number, y: number, half: number) => {
    const [left, right] = [x - half, x + half + 1];
    const [top, bottom] = [y - half, y + half + 1];
    const sum = (column: number, row: number) =>
      sums[row * (width + 1) + column]!;
    return (
      (sum(right, bottom) -
        sum(left, bottom) -
        sum(right, top) +
        sum(left, top)) /
      ((right - left) * (bottom - top))
    );
  };

interface Search {
  readonly averageOf: ReturnType<typeof averageIn>;
  readonly isGround: IsGround;
  /** How much darker a spot is than its surroundings, at the least. */
  readonly wanted: number;
  /** And at the most. */
  readonly farthest: number;
}

/** How light it is in one direction from a spot, or nothing beside the ground. */
function levelTowards(
  { averageOf, isGround }: Search,
  { x, y, radius }: Omit<Found, "depth">,
  angle: number,
): number | undefined {
  const half = Math.max(0, Math.round(radius * 0.4));
  let level = Infinity;
  for (const far of Around) {
    const column = Math.round(x + Math.cos(angle) * radius * far);
    const row = Math.round(y + Math.sin(angle) * radius * far);
    if (!isGround(column, row)) return undefined;
    level = Math.min(level, averageOf(column, row, half));
  }
  return level;
}

/** How much darker a spot is than all around it, or 0 if it is not one. */
function depthOf(search: Search, spot: Omit<Found, "depth">): number {
  const { averageOf, wanted, farthest } = search;
  const middle = Math.max(0, Math.round(spot.radius * 0.6));
  const inside = averageOf(spot.x, spot.y, middle);
  let [least, most, total] = [Infinity, 0, 0];
  for (let i = 0; i < Directions; i++) {
    const level = levelTowards(search, spot, (i / Directions) * 2 * Math.PI);
    if (level === undefined) return 0;
    least = Math.min(least, level);
    most = Math.max(most, level);
    total += level;
    // A line, a shadow or an edge goes on in some direction.
    if (least - inside < (wanted * least) / 2) return 0;
  }
  const usual = total / Directions;
  const depth = 1 - inside / usual;
  if (depth < wanted || depth > farthest) return 0;
  if (least - inside < (usual - inside) / 2) return 0;
  return (most - least) / usual > Uneven ? 0 : depth;
}

/** Spots of one size that are darker than all around them. */
function spotsOfSize(
  search: Search,
  { width, height }: Size,
  radius: number,
): Found[] {
  const found: Found[] = [];
  const step = Math.max(1, Math.floor(radius / 2));
  const edge = Math.ceil(radius * (Around[1] + 0.4)) + 1;
  for (let y = edge; y < height - edge; y += step) {
    for (let x = edge; x < width - edge; x += step) {
      if (!search.isGround(x, y)) continue;
      const depth = depthOf(search, { x, y, radius });
      if (depth > 0) found.push({ x, y, radius, depth });
    }
  }
  return found;
}

/** The radii to look for, each a little more than the last. */
function radiiUpTo(largest: number): number[] {
  const radii: number[] = [];
  for (let radius = Smallest; radius <= largest; radius *= Next) {
    radii.push(radius);
  }
  return radii;
}

/** The clearest first, without those that lie over a clearer one. */
function clearest(found: Found[]): Found[] {
  const kept: Found[] = [];
  for (const one of found.sort((a, b) => b.depth - a.depth)) {
    if (kept.length >= Most) break;
    const isApart = kept.every(
      ({ x, y, radius }) =>
        Math.hypot(x - one.x, y - one.y) > 2 * Math.max(radius, one.radius),
    );
    if (isApart) kept.push(one);
  }
  return kept;
}

/**
 * Blemishes on the skin of everyone, or lint on what they wear, the clearest
 * first. There is no model in it: whether a spot is a blemish, a freckle or a
 * button is for whoever looks at it to say.
 */
export function find(
  picture: Picture,
  { people, sensitivity, on = "skin" }: FindOptions,
): readonly Blemish[] {
  const { width, height } = picture;
  const { parts, isLighter, most, leastFace }: Ground = Grounds[on];
  const face = Math.max(faceHeight(people, height), height * leastFace);
  const radii = radiiUpTo(face * Largest);
  const look = {
    isGround: groundOf(picture, people, parts),
    wanted: Faint + (Fainter - Faint) * sensitivity,
    farthest: most,
  };
  const found = isLighter.flatMap((lighter) => {
    const averageOf = averageIn(sumsOf(picture, lighter), width);
    const search = { averageOf, ...look };
    return radii.flatMap((radius) => spotsOfSize(search, picture, radius));
  });
  return clearest(found).map(({ x, y, radius }) => ({
    x: (x + 0.5) / width,
    y: (y + 0.5) / height,
    // What is healed fades out at its edge, so it is a little larger.
    size: (radius * 1.6 + 1) / height,
  }));
}
