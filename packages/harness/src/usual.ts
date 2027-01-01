/** What this package does when the app that uses it doesn't say otherwise. */

/** How often a model is asked for one ask of the person. */
export const usualRounds = 6;
/** How many asks a small model remembers, the one at hand included. */
export const usualRemembered = 3;
/** From how many tokens on a conversation is summed up. */
export const usualSumsUpAt = 60_000;
/** How much of its room a model may fill. The rest is for the next ask. */
export const usualShareOfRoom = 0.6;
