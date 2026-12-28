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

export const FindErrorSchema = Schema.Union([ModelUnavailable, FindFailed]);
export type FindError = typeof FindErrorSchema.Type;

export const failedWith = (cause: unknown) =>
  new FindFailed({
    message: cause instanceof Error ? cause.message : String(cause),
  });
