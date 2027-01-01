import { Schema } from "effect";

/** The text of a page did not come, as without a connection. */
export class NotLoaded extends Schema.TaggedError<NotLoaded>()("NotLoaded", {
  path: Schema.String,
  cause: Schema.Defect(),
}) {}
