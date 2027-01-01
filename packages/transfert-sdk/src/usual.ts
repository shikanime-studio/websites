import type { Duration } from "effect";

/** What this package does when the app that asks doesn't say otherwise. */

/** How long an app waits for Transfert to make, email or end a link. */
export const usualPatience: Duration.Input = "20 seconds";
