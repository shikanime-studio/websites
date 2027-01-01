import type { PagePolicy } from "../policy";
import { Effect, Schema } from "effect";
import { Base64 } from "effect/encoding";

/** The browser can't read it as a picture. */
export class NotAPicture extends Schema.TaggedError<NotAPicture>()(
  "NotAPicture",
  { cause: Schema.Defect() },
) {}

type Size = Readonly<Record<"width" | "height", number>>;

/** As large as it may be, and never larger than it was. */
export function fitted({ width, height }: Size, longEdge: number): Size {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** On white, as a JPEG has nothing to see through. */
function drawn(bitmap: ImageBitmap, { width, height }: Size): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "white";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
  }
  return canvas;
}

/**
 * A small copy to send. It is drawn anew, so nothing else that is in the file
 * goes along, such as where it was taken.
 */
export const smallPicture = (
  file: Blob,
  {
    pictureEdge,
    pictureQuality,
  }: Pick<PagePolicy, "pictureEdge" | "pictureQuality">,
) =>
  Effect.acquireUseRelease(
    Effect.tryPromise(() => createImageBitmap(file)),
    (bitmap) =>
      Effect.tryPromise(async () => {
        const size = fitted(bitmap, pictureEdge);
        const small = await drawn(bitmap, size).convertToBlob({
          ...{ type: "image/jpeg", quality: pictureQuality },
        });
        const bytes = new Uint8Array(await small.arrayBuffer());
        return { jpeg: Base64.encode(bytes), ...size };
      }),
    (bitmap) => Effect.sync(() => bitmap.close()),
  ).pipe(Effect.mapError((cause) => new NotAPicture({ cause })));
