import { Schema } from "effect";

/** A model could not be downloaded, or is not the one that was asked for. */
export class ModelUnavailable extends Schema.TaggedError<ModelUnavailable>()(
  "ModelUnavailable",
  { reason: Schema.Literals(["offline", "missing", "damaged"]) },
) {}

/** Looking for people went wrong, for example for want of memory. */
export class FindFailed extends Schema.TaggedError<FindFailed>()("FindFailed", {
  message: Schema.String,
}) {}

/** All that can go wrong when people are looked for. */
export const PeopleError = Schema.Union([ModelUnavailable, FindFailed]);
export type PeopleError = typeof PeopleError.Type;

/** Whatever else goes wrong, as a failure to find people. */
export const fromUnknown = (cause: unknown): FindFailed =>
  new FindFailed({
    message: cause instanceof Error ? cause.message : String(cause),
  });
