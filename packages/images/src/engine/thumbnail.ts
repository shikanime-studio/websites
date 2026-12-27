import type { ImageSource } from "../codec/source";
import { Effect } from "effect";
import { readPreview } from "../codec/preview";
import { messageOf, UnreadablePhoto } from "../errors";
import { fitSize } from "./graph/plan";

const unreadable = (cause: unknown) =>
  new UnreadablePhoto({ message: messageOf(cause) });

/**
 * A small WebP of a photo as the camera made it. The browser scales images
 * well by itself, so this needs no GPU.
 */
export const createThumbnail = Effect.fnUntraced(function* (
  source: ImageSource,
  longEdge: number,
): Effect.fn.Return<Blob, UnreadablePhoto> {
  const preview = yield* readPreview(source);
  const canvas = yield* Effect.acquireUseRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(preview),
      catch: unreadable,
    }),
    (photo) =>
      Effect.sync(() => {
        const { width, height } = fitSize(photo.width, photo.height, longEdge);
        // Not `createImageBitmap(photo, { resizeWidth })`: Chrome then forgets
        // that the photo was already turned upright.
        const small = new OffscreenCanvas(width, height);
        const context = small.getContext("2d")!;
        context.imageSmoothingQuality = "high";
        context.drawImage(photo, 0, 0, width, height);
        return small;
      }),
    (photo) => Effect.sync(() => photo.close()),
  );
  return yield* Effect.tryPromise({
    try: () => canvas.convertToBlob({ type: "image/webp" }),
    catch: unreadable,
  });
});
