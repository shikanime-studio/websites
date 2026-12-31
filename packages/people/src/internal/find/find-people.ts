import type { FoundPeople, PhotoPart } from "@shikanime-studio/images/people";
import type { FaceLook } from "./faces";
import type { Area, Look, PartGrids, Size } from "./part-map";
import type { Region, Regions } from "./regions";
import { PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import { findFaces } from "./faces";
import { emptyMap, layOver, mapSizeOf, toBytes, Whole } from "./part-map";
import { None, regionsOf, spread } from "./regions";

/**
 * Finds the people in a photo, and what of them is where, with something that
 * tells the parts of a small picture. That sees a whole photo only roughly, so it
 * looks again at each person, and then at each head. In the faces that this
 * shows, something else tells the points of eyes and lips.
 */

/** The most people that are told apart. More are taken for those next to them. */
export const MostPeople = 8;

/** What is smaller, in cells, is not worth a look. */
const Smallest = 60;
/** Room around what is looked at, as a part of its size. */
const PersonRoom = 0.12;
const HeadRoom = 0.5;
/**
 * How much narrower than high an area may be, and the other way round. It is
 * looked at as a square, and someone who is stretched is harder to make out.
 */
const Narrowest = 0.7;
/** Another look at hardly less than before shows nothing new. */
const NotCloser = 0.6;

/** How much of a cell of the map is one of these parts. */
const shareOf = ({ width, height, shares }: PartGrids, ...of: PhotoPart[]) => {
  const starts = of.map((part) => PhotoParts.indexOf(part) * width * height);
  return (at: number) =>
    starts.reduce((sum, start) => sum + shares[start + at]!, 0);
};

function partsOf(map: PartGrids) {
  const backdrop = shareOf(map, "backdrop");
  const head = shareOf(map, "face", "hair");
  const face = shareOf(map, "face");
  return {
    isPerson: (at: number) => backdrop(at) < 0.5,
    isHead: (at: number) => head(at) > 0.5,
    isFace: (at: number) => face(at) > 0.5,
  };
}

const regionsIn = ({ width, height }: Size, isIn: (at: number) => boolean) =>
  regionsOf(isIn, width, width * height);

/** Around a middle, within the photo and at least so long. */
function sideOf(from: number, to: number, least: number): [number, number] {
  const length = Math.min(1, Math.max(to - from, least));
  const start = (from + to - length) / 2;
  return [Math.min(Math.max(0, start), 1 - length), length];
}

/** The area to look at for a region, with some room around it. */
export function areaAround(region: Region, map: Size, room: number): Area {
  const width = region.right - region.left + 1;
  const height = region.bottom - region.top + 1;
  const margin = room * Math.max(width, height);
  const [wide, high] = [width + 2 * margin, height + 2 * margin];
  const [left, across] = sideOf(
    (region.left - margin) / map.width,
    (region.right + 1 + margin) / map.width,
    (high * Narrowest) / map.width,
  );
  const [top, down] = sideOf(
    (region.top - margin) / map.height,
    (region.bottom + 1 + margin) / map.height,
    (wide * Narrowest) / map.height,
  );
  return { left, top, width: across, height: down };
}

/** Whether a look at one area shows nothing that one at the other did not. */
function isNoCloser(area: Area, seen: Area): boolean {
  const shared = (from: "left" | "top", length: "width" | "height") =>
    Math.max(
      0,
      Math.min(area[from] + area[length], seen[from] + seen[length]) -
        Math.max(area[from], seen[from]),
    );
  const size = area.width * area.height;
  return (
    shared("left", "width") * shared("top", "height") > 0.9 * size &&
    size > NotCloser * seen.width * seen.height
  );
}

/** The largest first, and only those worth it. */
const worthwhile = (regions: readonly Region[]): Region[] =>
  regions
    .filter(({ size }) => size >= Smallest)
    .sort((a, b) => b.size - a.size)
    .slice(0, MostPeople);

/** A bit of a head this much smaller than another beside it is part of it. */
const BitOfHead = 0.35;

/** Whether the smaller of two regions is right beside the larger. */
function isBeside(small: Region, large: Region): boolean {
  const room =
    Math.max(large.right - large.left, large.bottom - large.top) * 0.25;
  return (
    small.left <= large.right + room &&
    small.right >= large.left - room &&
    small.top <= large.bottom + room &&
    small.bottom >= large.top - room
  );
}

/** How large a person without a head is, at least, next to the largest one. */
const LeastOfPerson = 0.25;

/** The heads that show enough of a face, the largest first. */
function headsWithFace(
  { regions, labels }: Regions,
  isFace: (at: number) => boolean,
): Region[] {
  const faceCells = regions.map(() => 0);
  labels.forEach((head, at) => {
    if (head !== None && isFace(at)) faceCells[head]!++;
  });
  return regions
    .filter(
      ({ size }, index) =>
        size >= Smallest && faceCells[index]! >= Smallest / 4,
    )
    .sort((a, b) => b.size - a.size);
}

/** People as they are found, and whose the cells are that they were found by. */
function claimsOn(map: Size, bodies: Regions) {
  const labels = new Int32Array(map.width * map.height).fill(None);
  const found: Region[] = [];
  const taken = new Set<number>();
  /** Makes a region a person of its own, or part of one that is there. */
  const claim = (
    { regions, labels: from }: Regions,
    one: Region,
    as = found.push(one) - 1,
  ) => {
    const index = regions.indexOf(one);
    from.forEach((label, at) => {
      if (label !== index) return;
      labels[at] = as;
      const body = bodies.labels[at]!;
      if (body !== None) taken.add(body);
    });
  };
  return {
    ...{ labels, found, claim },
    isFull: () => found.length >= MostPeople,
    isTaken: (body: Region) => taken.has(bodies.regions.indexOf(body)),
  };
}

type Claims = ReturnType<typeof claimsOn>;

/** Each head is a person, but for a bit of one that lies beside it. */
function claimHeads(
  { claim, found, isFull }: Claims,
  heads: Regions,
  withFace: Region[],
) {
  for (const head of withFace) {
    const whole = found.findIndex(
      (other) => head.size < BitOfHead * other.size && isBeside(head, other),
    );
    if (whole >= 0) claim(heads, head, whole);
    else if (!isFull()) claim(heads, head);
  }
}

/** Bodies without a head that is known, if they are large enough. */
function claimBodies({ claim, isFull, isTaken }: Claims, bodies: Regions) {
  const largest = Math.max(0, ...bodies.regions.map(({ size }) => size));
  for (const body of worthwhile(bodies.regions)) {
    if (isFull() || body.size < LeastOfPerson * largest) break;
    if (!isTaken(body)) claim(bodies, body);
  }
}

/** The number of each person, counted from the left. */
function fromTheLeft(found: readonly Region[]): number[] {
  const order = found
    .map(({ middle: [x, y] }, index) => ({ x, y, index }))
    .sort((a, b) => a.x - b.x || a.y - b.y);
  return found.map((_, index) => order.findIndex((one) => one.index === index));
}

/**
 * Whose every cell is. A person is known by a face, and what is joined to it is
 * theirs. Those of whom no face shows are known by being apart from the others.
 */
export function tellApart(
  map: PartGrids,
): Pick<FoundPeople, "count" | "people"> {
  const { isPerson, isHead, isFace } = partsOf(map);
  const bodies = regionsIn(map, isPerson);
  const heads = regionsIn(map, isHead);
  const claims = claimsOn(map, bodies);
  claimHeads(claims, heads, headsWithFace(heads, isFace));
  claimBodies(claims, bodies);

  const { labels, found } = claims;
  spread(labels, isPerson, map.width);
  spread(labels, () => true, map.width);
  const numbers = fromTheLeft(found);
  return {
    count: found.length,
    people: Uint8Array.from(labels, (label) => numbers[label] ?? 0),
  };
}

/** Who is in a photo of this size, found by looking at it part by part. */
export const findPeople = Effect.fnUntraced(function* <E, R>(
  photo: Size,
  look: Look<E, R>,
  lookAtFace: FaceLook<E, R>,
): Effect.fn.Return<FoundPeople, E, R> {
  const map = emptyMap(mapSizeOf(photo));
  const { width, height } = map;
  const seen: Area[] = [];
  const lookAt = Effect.fnUntraced(function* (area: Area) {
    if (seen.some((other) => isNoCloser(area, other))) return;
    seen.push(area);
    layOver(map, yield* look(area), area);
  });
  yield* lookAt(Whole);
  const { isPerson, isHead } = partsOf(map);
  for (const [isIn, room] of [
    [isPerson, PersonRoom],
    [isHead, HeadRoom],
  ] as const) {
    const { regions } = regionsIn(map, isIn);
    for (const region of worthwhile(regions)) {
      yield* lookAt(areaAround(region, map, room));
    }
  }
  const known = tellApart(map);
  const faces = yield* findFaces(map, known.people, lookAtFace);
  return { width, height, ...known, parts: toBytes(map), ...faces, bodies: [] };
});
