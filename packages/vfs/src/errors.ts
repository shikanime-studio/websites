/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import { Schema } from "effect";

/**
 * Everything that can go wrong with a file, wherever it is. They are schemas,
 * so that they can cross from a server or a worker.
 */

/** Nothing has this id, or not any more. */
export class NotFound extends Schema.TaggedError<NotFound>()("NotFound", {
  id: Schema.String,
}) {}

/** Another file or folder of this folder has the name. */
export class NameTaken extends Schema.TaggedError<NameTaken>()("NameTaken", {
  name: Schema.String,
}) {}

/** A name that not every place can keep. */
export class BadName extends Schema.TaggedError<BadName>()("BadName", {
  name: Schema.String,
}) {}

/** Someone else wrote the file first. Read it again before writing. */
export class Changed extends Schema.TaggedError<Changed>()("Changed", {
  id: Schema.String,
}) {}

/** Not signed in, or not allowed. */
export class Denied extends Schema.TaggedError<Denied>()("Denied", {}) {}

/** There is no room left. */
export class Full extends Schema.TaggedError<Full>()("Full", {}) {}

/** The contents were not as long as announced. Nothing was written. */
export class WrongSize extends Schema.TaggedError<WrongSize>()("WrongSize", {
  expected: Schema.Finite,
  actual: Schema.Finite,
}) {}

/** The place can't be reached, or broke down. Trying again may help. */
export class Unavailable extends Schema.TaggedError<Unavailable>()(
  "Unavailable",
  { message: Schema.String },
) {}

export type ReadError = Denied | NotFound | Unavailable;
export type WriteError =
  | BadName
  | Changed
  | Full
  | NameTaken
  | ReadError
  | WrongSize;
