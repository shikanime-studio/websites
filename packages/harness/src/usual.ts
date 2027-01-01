import type { ReplyLimits } from "./reply";

/** What this package does when the app that uses it doesn't say otherwise. */

/** How often a model is asked for one ask of the person. */
export const usualRounds = 6;
/** How many asks a small model remembers, the one at hand included. */
export const usualRemembered = 3;
/** Some sliders and a sentence are far less than these tokens. */
export const usualReply: ReplyLimits = {
  mostTokens: 8000,
  retries: 2,
  longestWait: 5000,
};
