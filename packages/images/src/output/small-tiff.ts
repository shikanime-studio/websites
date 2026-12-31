import type { Bytes } from "./bytes";
import { Effect, Stream } from "effect";
import { DrawFailed, messageOf } from "../errors";
import { colorSpaces } from "./color-space";
import { iccProfile } from "./icc";
import { encodeTiff } from "./tiff";

/** A small picture as a TIFF, for notes on a photo that has no edits yet. */

const failed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

/** What a browser shows for a picture, as red, green, blue and opacity. */
const pixelsOf = Effect.fnUntraced(function* (picture: Blob) {
  const bitmap = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(picture),
      catch: failed,
    }),
    (it) => Effect.sync(() => it.close()),
  );
  return yield* Effect.try({
    try: () => {
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d");
      if (!context) throw new Error("There is no canvas to draw it on");
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, width, height);
    },
    catch: failed,
  });
}, Effect.scoped);

export const smallTiff = Effect.fnUntraced(function* (
  picture: Blob,
  packet: Bytes,
) {
  const { width, height, data } = yield* pixelsOf(picture);
  const channels = 3;
  return yield* encodeTiff({
    ...{ width, height, channels, depth: 8 },
    rows: Stream.succeed(
      Uint8Array.from(
        { length: width * height * channels },
        (_, i) => data[Math.floor(i / channels) * 4 + (i % channels)]!,
      ),
    ),
    profile: iccProfile(colorSpaces.srgb),
    ...{ tags: [], notes: packet },
  });
});
