import { Cause, Predicate } from "effect";

/**
 * What kind of error it is. Not its `name` where it has a tag: an error can say
 * whose name is taken, and `name` is then that.
 */
export const kindOf = (error: unknown): string => {
  if (Predicate.hasProperty(error, "_tag") && typeof error._tag === "string") {
    return error._tag;
  }
  return error instanceof Error ? error.name : "Unknown";
};

/** All that went wrong, but for what nobody waited for any more. */
export const failuresOf = (cause: Cause.Cause<unknown>): readonly unknown[] =>
  cause.reasons.flatMap((reason) => {
    if (Cause.isInterruptReason(reason)) return [];
    return [Cause.isFailReason(reason) ? reason.error : reason.defect];
  });
