import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How long a web worker stays with nothing to do. */
export const usualRest: Duration.Input = "1 minute";

/** The browser reads a file after the click, and doesn't say when it is done. */
export const usualReadWithin: Duration.Input = "1 minute";
