import type { ImageSource } from "./source";
import { Effect } from "effect";
import { UnreadablePhoto } from "../errors";
import { createRawImageDataView } from "./raw";

/**
 * What the browser can draw: the JPEG inside a RAW file, and any other file as
 * it is, without copying it.
 */
export const readPreview = Effect.fnUntraced(function* (
  source: ImageSource,
): Effect.fn.Return<Blob, UnreadablePhoto> {
  const view = yield* createRawImageDataView(source);
  if (!view) return source.file;
  const jpeg = view.getJpegImage();
  if (!jpeg) {
    const message = "This RAF has no image that can be read";
    return yield* new UnreadablePhoto({ message });
  }
  return new Blob([jpeg], { type: "image/jpeg" });
});
