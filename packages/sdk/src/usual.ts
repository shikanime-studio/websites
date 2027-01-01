import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How long a page waits for a server when it has a copy to show. */
export const usualWait: Duration.Input = "4 seconds";

/** How long an app waits for the card of what another app has. */
export const usualCardWait: Duration.Input = "10 seconds";

/** A token is not used for its last minute, as a call takes a moment. */
export const usualTokenMargin: Duration.Input = "1 minute";
