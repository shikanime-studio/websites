import * as Schema from "effect/Schema";

/** A legal page in one language, as the build makes it of its file. */
export const LegalText = Schema.Struct({
  title: Schema.NonEmptyString,
  summary: Schema.NonEmptyString,
  /** The day it last changed. */
  updated: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
  html: Schema.NonEmptyString,
  headings: Schema.Array(
    Schema.Struct({
      depth: Schema.Number,
      id: Schema.NonEmptyString,
      text: Schema.String,
    }),
  ),
});
