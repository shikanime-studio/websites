import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";

/** What more than one worker is given or answers with. */

export const BlobSchema = cloned(
  (value): value is Blob => value instanceof Blob,
);
export const FileSchema = cloned(
  (value): value is File => value instanceof File,
);

/** A photo to read, and what kind of file it is. */
export const photoFields = {
  file: FileSchema,
  mimeType: Schema.optional(Schema.String),
};
