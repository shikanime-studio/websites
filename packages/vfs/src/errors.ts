import { Effect, Schema } from "effect";

/**
 * Everything that can go wrong with a file, wherever it is. They are schemas,
 * so that they can cross from a server or a worker, and say with which status.
 */

/** Nothing has this id, or not any more. */
export class NotFound extends Schema.TaggedError<NotFound>()(
  "NotFound",
  {
    id: Schema.String,
  },
  { httpApiStatus: 404 },
) {}

/** Another file or folder of this folder has the name. */
export class NameTaken extends Schema.TaggedError<NameTaken>()(
  "NameTaken",
  {
    name: Schema.String,
  },
  { httpApiStatus: 409 },
) {}

/** A name that not every place can keep. */
export class BadName extends Schema.TaggedError<BadName>()(
  "BadName",
  {
    name: Schema.String,
  },
  { httpApiStatus: 400 },
) {}

/** Someone else wrote the file first. Read it again before writing. */
export class Changed extends Schema.TaggedError<Changed>()(
  "Changed",
  {
    id: Schema.String,
  },
  { httpApiStatus: 412 },
) {}

/** Not signed in, or not allowed. */
export class Denied extends Schema.TaggedError<Denied>()(
  "Denied",
  {},
  { httpApiStatus: 403 },
) {}

/** There is no room left, for this person or for everyone together. */
export class Full extends Schema.TaggedError<Full>()(
  "Full",
  {
    room: Schema.Literals(["person", "everyone"]).pipe(
      // Most places have only the room of a person, and don't say so.
      Schema.withDecodingDefaultKey(Effect.succeed("person" as const)),
      Schema.withConstructorDefault(Effect.succeed("person" as const)),
    ),
  },
  { httpApiStatus: 507 },
) {}

/**
 * Whoever keeps the files takes no more from anyone. To delete some of one's
 * own may not help, unlike with `Full`.
 */
export class StudioFull extends Schema.TaggedError<StudioFull>()(
  "StudioFull",
  {},
  { httpApiStatus: 507 },
) {}

/** The contents were not as long as announced. Nothing was written. */
export class WrongSize extends Schema.TaggedError<WrongSize>()(
  "WrongSize",
  {
    expected: Schema.Finite,
    actual: Schema.Finite,
  },
  { httpApiStatus: 400 },
) {}

/** The place can't be reached, or broke down. Trying again may help. */
export class Unavailable extends Schema.TaggedError<Unavailable>()(
  "Unavailable",
  { message: Schema.String },
  { httpApiStatus: 503 },
) {}

/** A folder can't go into itself, or into one that it holds. */
export class InsideItself extends Schema.TaggedError<InsideItself>()(
  "InsideItself",
  { id: Schema.String },
  { httpApiStatus: 409 },
) {}

export const ReadErrors = [Denied, NotFound, Unavailable] as const;
export const WriteErrors = [
  ...ReadErrors,
  BadName,
  Changed,
  Full,
  NameTaken,
  StudioFull,
  WrongSize,
] as const;

export type ReadError = InstanceType<(typeof ReadErrors)[number]>;
export type WriteError = InstanceType<(typeof WriteErrors)[number]>;
