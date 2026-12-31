import type { RecordPolicy } from "../policy";
import type { Drag, Past, RecordOfFade } from "./record";

/** What the graphs draw, as paths in a box of 100 by 100. Pure. */

const Full = 100;

const box = (x: number, y: number, width: number, height: number): string =>
  `M${x},${y}h${width}v${height}h${-width}z`;

/** From 0 to 1. */
const share = (part: number): number => Math.min(1, Math.max(0, part));

/** One row each, so that what runs at the same time is under each other. */
export const Lanes = ["draw", "open", "small", "export", "other"] as const;
export type Lane = (typeof Lanes)[number];

/** By the name of the request to the photo engine. */
const lanes: ReadonlyMap<string, Lane> = new Map([
  ["render", "draw"],
  ["exif", "open"],
  ["load", "open"],
  ["open", "open"],
  ["thumbnail", "small"],
  ["export", "export"],
]);

export const laneOf = (name: string): Lane => lanes.get(name) ?? "other";

/** How far back the graph goes, in milliseconds. */
export const Minute = 60_000;

/** What took less is drawn as long as this, or nobody would see it. */
const Shortest = 400;

/** What was going on in the last minute, and what still is. */
export function lastMinute(
  { past, running }: Pick<RecordOfFade, "past" | "running">,
  now: number,
): readonly Past[] {
  const still = Array.from(running.values(), (one) => ({
    ...{ ...one, until: Math.max(one.since, now), ending: "done" as const },
  }));
  return [...past, ...still].filter(
    ({ since, until }) => until > now - Minute && since <= now,
  );
}

/** From 0, a minute ago, to 1, now. */
const placeOf = (at: number, now: number): number =>
  share(1 - (now - at) / Minute);

export interface MinutePaths {
  readonly fine: string;
  readonly failed: string;
}

/** A bar for each piece of work, from its start to its end. */
export function minutePaths(work: readonly Past[], now: number): MinutePaths {
  const tall = Full / Lanes.length;
  const barOf = ({ name, since, until }: Past) => {
    const end = Math.max(until, since + Shortest);
    // What has only just begun would stick out on the right.
    const from = placeOf(Math.min(since, now - Shortest), now) * Full;
    const width = placeOf(end, now) * Full - from;
    const y = (Lanes.indexOf(laneOf(name)) + 0.2) * tall;
    return box(from, y, width, tall * 0.6);
  };
  const isFailed = ({ ending }: Past) => ending === "failed";
  return {
    fine: work
      .filter((one) => !isFailed(one))
      .map(barOf)
      .join(""),
    failed: work.filter(isFailed).map(barOf).join(""),
  };
}

/** Near enough to be what someone points at, in milliseconds. */
const Near = 1500;

/** The work under a place in the graph: both from 0 to 1. */
export function workAt(
  work: readonly Past[],
  now: number,
  place: { readonly x: number; readonly y: number },
): Past | null {
  const at = now - (1 - place.x) * Minute;
  const lane =
    Lanes[Math.min(Lanes.length - 1, Math.floor(place.y * Lanes.length))];
  const away = ({ since, until }: Past) => Math.max(since - at, at - until, 0);
  return work
    .filter((one) => laneOf(one.name) === lane && away(one) <= Near)
    .reduce<Past | null>(
      (nearest, one) => (nearest && away(nearest) <= away(one) ? nearest : one),
      null,
    );
}

/** The longest that a frame may take before a drag looks like pictures. */
export const longestFrame = ({
  fewestFrames,
}: Pick<RecordPolicy, "fewestFrames">): number => 1000 / fewestFrames;

/** Fewer than these are not stretched over all of the graph. */
const FewestBars = 40;

/** The last frames of the last drags, the newest last. */
export const lastFrames = (
  drags: readonly Drag[],
  { gaps: most }: Pick<RecordPolicy, "gaps">,
): readonly number[] => drags.flatMap(({ gaps }) => gaps).slice(-most);

export interface FramePaths {
  readonly fine: string;
  readonly slow: string;
}

/** A bar for each frame, as tall as it took long. The limit is halfway. */
export function framePaths(
  frames: readonly number[],
  policy: Pick<RecordPolicy, "fewestFrames">,
): FramePaths {
  const longest = longestFrame(policy);
  // What is over it is cut off.
  const tallest = longest * 2;
  const wide = Full / Math.max(FewestBars, frames.length);
  const barsOf = (isSlow: boolean) =>
    frames
      .map((took, i) => {
        if (took > longest !== isSlow) return "";
        const tall = Math.max(0.02, share(took / tallest)) * Full;
        return box(i * wide, Full - tall, wide * 0.7, tall);
      })
      .join("");
  return { fine: barsOf(false), slow: barsOf(true) };
}

/** What the scale of durations has a mark at, in milliseconds. */
export const DurationMarks = [1, 10, 100, 1000, 10_000] as const;
const LongestDuration = 60_000;

/** Ten times as long is always as far to the right. From 0 to 1. */
export const durationPlace = (millis: number): number =>
  share(Math.log10(Math.max(1, millis)) / Math.log10(LongestDuration));
