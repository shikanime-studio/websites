import type { Duration } from "effect";

/** What this package does when the app that sends doesn't say otherwise. */

/** How long an app waits for Cloudflare to take an email. */
export const usualPatience: Duration.Input = "15 seconds";

/** For how long it is known that an email was sent, so not to send it twice. */
export const usualKeptFor: Duration.Input = "30 days";
