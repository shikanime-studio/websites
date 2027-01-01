import type { Tool } from "@shikanime-studio/harness";
import type { PagePolicy } from "../policy";
import { Effect, Schema } from "effect";
import { Base64 } from "effect/encoding";

/** Pictures that people add to what they ask. */

/** The browser can't read it as a picture. */
export class NotAPicture extends Schema.TaggedError<NotAPicture>()(
  "NotAPicture",
  { cause: Schema.Defect() },
) {}

/** As large as it may be, and never larger than it was. */
export function fitted(
  { width, height }: { readonly width: number; readonly height: number },
  longEdge: number,
) {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** On white, as a JPEG has nothing to see through. */
function drawn(bitmap: ImageBitmap, longEdge: number): OffscreenCanvas {
  const size = fitted(bitmap, longEdge);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "white";
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
  }
  return canvas;
}

/**
 * A small copy for a model to look at. It is drawn anew, so nothing else that is
 * in the file goes along, such as where it was taken.
 */
export const readAdded = (
  file: Blob,
  { edge, quality }: Pick<PagePolicy["ask"], "edge" | "quality">,
): Effect.Effect<Tool.Picture, NotAPicture> =>
  Effect.acquireUseRelease(
    Effect.tryPromise(() => createImageBitmap(file)),
    (bitmap) =>
      Effect.tryPromise(async () => {
        const type = "image/jpeg";
        const small = await drawn(bitmap, edge).convertToBlob({
          ...{ type, quality },
        });
        const bytes = new Uint8Array(await small.arrayBuffer());
        return { data: Base64.encode(bytes), mimeType: small.type };
      }),
    (bitmap) => Effect.sync(() => bitmap.close()),
  ).pipe(Effect.mapError((cause) => new NotAPicture({ cause })));

/** To show it on the page. */
export const addressOf = ({ data, mimeType }: Tool.Picture): string =>
  `data:${mimeType};base64,${data}`;
