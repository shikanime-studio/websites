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
 * In milliseconds: how long typing pauses before a text is handed over. A plain
 * number, as above.
 */
export const usualTypingPause = 250;
