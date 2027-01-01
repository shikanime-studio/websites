import type { Point } from "@shikanime-studio/foundation/places/place";
import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import type { PagePolicy } from "../policy";

export type Nearness = Pick<PagePolicy, "nearMeters">;

const EARTH = 6_371_000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How far apart two points are, along the ground. */
export function metersBetween(one: Point, other: Point): number {
  const half = (a: number, b: number) => Math.sin(radians(b - a) / 2) ** 2;
  const part =
    half(one.lat, other.lat) +
    Math.cos(radians(one.lat)) *
      Math.cos(radians(other.lat)) *
      half(one.lng, other.lng);
  return 2 * EARTH * Math.asin(Math.sqrt(Math.min(1, part)));
}

/** A position that may be a street away does not say that someone is there. */
export const isThere = (
  position: LivePosition,
  place: Point,
  { nearMeters }: Nearness,
): boolean =>
  position.accuracy <= nearMeters &&
  metersBetween(position, place) <= nearMeters;
