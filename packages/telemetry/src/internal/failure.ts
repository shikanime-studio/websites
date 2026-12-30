import { Cause } from "effect";

/** All that went wrong, but for what nobody waited for any more. */
export const failuresOf = (cause: Cause.Cause<unknown>): readonly unknown[] =>
  cause.reasons.flatMap((reason) => {
    if (Cause.isInterruptReason(reason)) return [];
    return [Cause.isFailReason(reason) ? reason.error : reason.defect];
  });
