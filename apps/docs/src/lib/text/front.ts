import { Schema } from "effect";

/** What a page of `docs/` says of itself above its text. */
export const DocsFront = Schema.Struct({
  /** Its place among the pages of its folder. */
  position: Schema.Number,
  /** Its name in the list, when the title is not the one to show. */
  label: Schema.optional(Schema.String),
});

/** The README of a package says nothing there. */
export const LibraryFront = Schema.Struct({});
