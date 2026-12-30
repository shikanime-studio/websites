import { Schema } from "effect";

/** An encoder could not be started, or did not make a file. */
export class EncodeFailed extends Schema.TaggedError<EncodeFailed>()(
  "EncodeFailed",
  { message: Schema.String },
) {}

/** The photo and what the encoder needs beside it do not fit in its memory. */
export class TooManyPixels extends Schema.TaggedError<TooManyPixels>()(
  "TooManyPixels",
  {},
) {}

export const failedWith = (cause: unknown): EncodeFailed | TooManyPixels =>
  cause instanceof TooManyPixels
    ? cause
    : new EncodeFailed({
        message: cause instanceof Error ? cause.message : String(cause),
      });
