import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How long a web worker stays with nothing to do. */
export const usualRest: Duration.Input = "1 minute";

/** The browser reads a file after the click, and doesn't say when it is done. */
export const usualReadWithin: Duration.Input = "1 minute";

/** How many words a text of usual length has, such as a part of a guide. */
export const usualTextLength = 80;

/** How many letters of a text show where a word is in it. */
export const usualExcerptLength = 140;
/** How many letters come before the word, on one line of a phone. */
export const usualLead = 24;
/** How many letters an excerpt may lose, so as not to cut a word. */
export const usualEdge = 20;
