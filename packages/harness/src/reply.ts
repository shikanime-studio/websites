import { Schema } from "effect";

/** How far a model at a provider may go for one reply. */
export const ReplyLimits = Schema.Struct({
  /** What one reply can cost. */
  mostTokens: Schema.Int,
  /** How often a provider that is busy is asked again. */
  retries: Schema.Int,
  /** In milliseconds: the longest that it may ask to wait before that. */
  longestWait: Schema.Int,
});
export type ReplyLimits = typeof ReplyLimits.Type;
