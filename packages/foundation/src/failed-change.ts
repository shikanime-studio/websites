import { Schema } from "effect";

/** Sending a change broke in a way that nobody planned for. */
export class ChangeFailed extends Schema.TaggedError<ChangeFailed>()(
  "ChangeFailed",
  {},
) {}

/** A device that keeps nothing got no answer, so the change is not made. */
export class ChangeLost extends Schema.TaggedError<ChangeLost>()(
  "ChangeLost",
  {},
) {}
