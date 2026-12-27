import type { ExifTagEntry } from "../codec/exif/exif";
import { Effect, Schema } from "effect";
import { withExif } from "../codec/exif/exif-write";
import { DrawFailed, messageOf } from "../errors";

export const ExportFormatSchema = Schema.Literals([
  "image/jpeg",
  "image/webp",
  "image/png",
]);
export type ExportFormat = typeof ExportFormatSchema.Type;

/** How a photo leaves the editor. */
export const ExportOptionsSchema = Schema.Struct({
  type: ExportFormatSchema,
  /** From 0 to 1. A PNG has no use for it. */
  quality: Schema.Finite,
  /** The most pixels along the longest side; all there are when left out. */
  longEdge: Schema.optional(Schema.Finite),
});
export type ExportOptions = typeof ExportOptionsSchema.Type;

/** A drawn photo as a file. A JPEG also says how it was taken. */
export const encodePhoto = Effect.fnUntraced(function* (
  bitmap: ImageBitmap,
  { type, quality }: ExportOptions,
  tags: readonly ExifTagEntry[],
): Effect.fn.Return<Blob, DrawFailed> {
  const file = yield* Effect.tryPromise({
    try: () => {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("bitmaprenderer")!;
      context.transferFromImageBitmap(bitmap);
      return canvas.convertToBlob({ type, quality });
    },
    catch: (cause) => new DrawFailed({ message: messageOf(cause) }),
  });
  // A browser that cannot write a format makes a PNG instead.
  if (file.type !== type) {
    return yield* new DrawFailed({
      message: `This browser cannot write ${type}`,
    });
  }
  return type === "image/jpeg" ? withExif(file, tags) : file;
});
