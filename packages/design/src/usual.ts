import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How long the sign of an action that ended stays on its button. */
export const usualSignStays: Duration.Input = "2 seconds";
/**
 * For how many seconds a browser remembers a choice, such as the theme: a year.
 * A plain number, as the smallest page reads it and has no `Duration`.
 */
export const usualChoiceKept = 60 * 60 * 24 * 365;

/**
 * How a part of a page waits, in milliseconds. Plain numbers, for the same
 * reason.
 */
export interface Waits {
  /** What is there sooner shows no outline before it. */
  readonly quiet: number;
  /** An outline that showed stays at least so long, so that it never flashes. */
  readonly stays: number;
  /** What was read waits so long for its pictures and smaller parts. */
  readonly patience: number;
}
export const usualWaits: Waits = { quiet: 200, stays: 300, patience: 1000 };

/** How many cards an outline has: as many as fill a first screen. */
export const usualCards = 6;
/** How many rows an outline has. */
export const usualRows = 3;

/** How a list that can grow is drawn. */
export interface LongLists {
  /** A list of so many things or fewer is drawn whole. */
  readonly whole: number;
  /** How much is drawn above and below what is in sight, in windows. */
  readonly beside: number;
}
export const usualLongLists: LongLists = { whole: 60, beside: 1 };

/** How many lists keep their sizes for the way back to them. */
export const usualListsKept = 20;

/**
 * In milliseconds: how long typing pauses before a text is handed over. A plain
 * number, as above.
 */
export const usualTypingPause = 250;
