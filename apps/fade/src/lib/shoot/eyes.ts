import type { FoundPeople, PeoplePart } from "@shikanime-studio/images";
import type { Area } from "./sharpness";
import { HandParts } from "@shikanime-studio/images/people";

/** What the outlines of faces say about eyes. */

type Faces = Pick<FoundPeople, "outlines">;
interface Size {
  readonly width: number;
  readonly height: number;
}
type Place = readonly [number, number];

/** An eye that is shorter, in pixels, is too small to tell. */
export const ShortestEye = 12;

/** Twice the area inside a closed line. */
const twiceAreaOf = (line: readonly Place[]): number =>
  Math.abs(
    line.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = line[(i + 1) % line.length]!;
      return sum + x * nextY - nextX * y;
    }, 0),
  );

/** The longest way from one place to another. */
const lengthOf = (line: readonly Place[]): number =>
  Math.max(
    0,
    ...line.flatMap(([x, y], i) =>
      line.slice(i + 1).map(([u, v]) => Math.hypot(u - x, v - y)),
    ),
  );

/**
 * How far an eye is open: its height as a part of its length, as if it were an
 * ellipse. It is the same however the head is turned to a side.
 */
export function opennessOf(line: readonly Place[]): number | null {
  const length = lengthOf(line);
  if (length < ShortestEye) return null;
  return (twiceAreaOf(line) * 2) / Math.PI / length ** 2;
}

const inPixels = (
  line: ReadonlyArray<Place>,
  { width, height }: Size,
): Place[] => line.map(([x, y]) => [x * width, y * height]);

/**
 * How far the eyes of each person are open whose eyes are large enough in a
 * picture of this size. It is the wider one that counts: a wink is no accident,
 * and an eye behind hair or a nose is only guessed at.
 */
export function openEyesOf({ outlines }: Faces, size: Size): number[] {
  const widest = new Map<number, number>();
  for (const { person, part, loops } of outlines) {
    if (part !== "eyes") continue;
    for (const loop of loops) {
      const open = opennessOf(inPixels(loop, size));
      if (open === null) continue;
      widest.set(person, Math.max(widest.get(person) ?? 0, open));
    }
  }
  return [...widest.values()];
}

/** These go to the side of the face, above or below it, and past it, or hold it. */
const BesideFace: ReadonlySet<PeoplePart> = new Set([
  "hollows",
  "hairline",
  "neck",
  ...HandParts,
]);

/** Where the eyes and mouths are, with what is between: that has to be sharp. */
export function faceAreasOf({ outlines }: Faces, size: Size): Area[] {
  const places = new Map<number, Place[]>();
  for (const { person, part, loops } of outlines) {
    if (BesideFace.has(part)) continue;
    const all = places.get(person) ?? [];
    all.push(...loops.flatMap((loop) => inPixels(loop, size)));
    places.set(person, all);
  }
  const within = (value: number, most: number) =>
    Math.max(0, Math.min(most, Math.round(value)));
  return Array.from(places.values(), (all) => {
    const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
    return {
      left: within(Math.min(...xs), size.width),
      top: within(Math.min(...ys), size.height),
      right: within(Math.max(...xs), size.width),
      bottom: within(Math.max(...ys), size.height),
    };
  });
}
