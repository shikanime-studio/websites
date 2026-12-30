import { Schema } from "effect";

/** Too much was asked in a short time. The same can be asked again later. */
export class TooFast extends Schema.TaggedError<TooFast>()(
  "TooFast",
  {},
  { httpApiStatus: 429 },
) {}
