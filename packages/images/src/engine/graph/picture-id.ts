import { Schema } from "effect";

/** Names a picture by what is in it: the start of its SHA-256, in hexadecimal. */
export const PictureIdSchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-f]{32}$/),
);

/**
 * With so many an effect can draw. Each takes room on the GPU, and is loaded
 * before the first drawing.
 */
export const MostPictures = 4;
