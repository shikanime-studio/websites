import { Schema } from "effect";

const shared = {
  /** Says nothing by itself: only the place it came from can read it. */
  id: Schema.String,
  name: Schema.String,
  /** Someone else's, which who asks can read but neither change nor remove. */
  isLocked: Schema.optional(Schema.Boolean),
};

export const FolderSchema = Schema.Struct({
  kind: Schema.Literal("folder"),
  ...shared,
});

export const FileSchema = Schema.Struct({
  kind: Schema.Literal("file"),
  ...shared,
  size: Schema.Finite,
  /** In milliseconds, as in `File`. */
  modifiedAt: Schema.Finite,
  /** Another one for each content the file has had. */
  revision: Schema.String,
});

export const EntrySchema = Schema.Union([FileSchema, FolderSchema]);

export type FolderEntry = typeof FolderSchema.Type;
export type FileEntry = typeof FileSchema.Type;
export type Entry = typeof EntrySchema.Type;

/* eslint-disable-next-line no-control-regex -- they are what is refused */
const Forbidden = /[\u0000-\u001F/\\:*?"<>|]|[. ]$|^$/;
/** Half of a character, which no encoding can hold. */
const Broken = /\p{Surrogate}/u;
const MaxLength = 255;

/** Whether every system, and every drive, can keep a file of this name. */
export const isName = (name: string): boolean =>
  !Forbidden.test(name) &&
  !Broken.test(name) &&
  new TextEncoder().encode(name).length <= MaxLength;
