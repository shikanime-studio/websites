import { Spot } from "@shikanime-studio/guide";
import { Equal } from "effect";

/** The pages that were opened one after another, the one on screen last. */
export interface Trail {
  readonly before: readonly Spot.Spot[];
  readonly now: Spot.Spot;
}

export const startOfTrail: Trail = { before: [], now: Spot.first };

/** How far back one can go. */
const Longest = 50;

/** Opening the same spot again leads there, but is no step. */
export const openIn = (trail: Trail, spot: Spot.Spot): Trail =>
  Equal.equals(trail.now, spot)
    ? { ...trail, now: { ...spot } }
    : { before: [...trail.before, trail.now].slice(-Longest), now: spot };

export const backIn = (trail: Trail): Trail => {
  const now = trail.before.at(-1);
  return now ? { before: trail.before.slice(0, -1), now } : trail;
};
