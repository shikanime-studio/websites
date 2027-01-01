import type { PicturePolicy, Writing } from "./picture-policy";
import { MostPictureBytes } from "@shikanime-studio/fade-sdk/shared-module";
import { fitSize } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Effect, Schema } from "effect";
import { typeOfFile } from "../photos/fs";
import { guessBlend } from "./guess-blend";

/** Making a picture that an effect can draw with out of a file. */

export class PictureUnreadable extends Schema.TaggedError<PictureUnreadable>()(
  "PictureUnreadable",
  { cause: Schema.Defect() },
) {}

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new PictureUnreadable({ cause }),
  });

/** A picture on a canvas that is no larger than this. */
const drawn = Effect.fnUntraced(function* (
  bitmap: ImageBitmap,
  longEdge: number,
) {
  const { width, height } = fitSize(bitmap.width, bitmap.height, longEdge);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) {
    return yield* new PictureUnreadable({ cause: "There is no canvas" });
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  return { canvas, context };
});

/** Safari writes no WebP, and gives a PNG that is far larger. */
const written = Effect.fnUntraced(function* (
  bitmap: ImageBitmap,
  { longEdge, quality }: Writing,
) {
  const { canvas } = yield* drawn(bitmap, longEdge);
  const writeAs = (type: "image/jpeg" | "image/webp") =>
    attempt(() => canvas.convertToBlob({ type, quality }));
  const small = yield* writeAs("image/webp");
  const isDone = small.type === "image/webp" || small.size <= MostPictureBytes;
  return isDone ? small : yield* writeAs("image/jpeg");
});

/** The best that is small enough to be shared. */
const fitted = Effect.fnUntraced(function* (
  bitmap: ImageBitmap,
  sizes: PicturePolicy["sizes"],
) {
  for (const size of sizes) {
    const small = yield* written(bitmap, size);
    if (small.size <= MostPictureBytes) return small;
  }
  return yield* new PictureUnreadable({ cause: "It stays too large" });
});

/** A small picture of a file, and how it most likely goes over a photo. */
export const readPicture = Effect.fnUntraced(function* (
  file: File,
  policy: PicturePolicy,
) {
  const reader = yield* PhotoReader;
  const mimeType = yield* typeOfFile(file);
  const [{ longEdge }] = policy.sizes;
  const photo = yield* reader.thumbnail({ file, mimeType }, longEdge);
  const bitmap = yield* Effect.acquireRelease(
    attempt(() => createImageBitmap(photo)),
    (bitmap) => Effect.sync(() => bitmap.close()),
  );
  const { canvas, context } = yield* drawn(bitmap, policy.glance);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return {
    picture: yield* fitted(bitmap, policy.sizes),
    blend: guessBlend(data, policy),
  };
}, Effect.scoped);
