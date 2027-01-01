import type { CropParams, Framing, Size } from "@shikanime-studio/images";
import {
  frameCrop,
  frameUvOf,
  messageOf,
  UnreadablePhoto,
} from "@shikanime-studio/images";
import { Effect } from "effect";

/** Crops small pictures of photos, which needs no GPU. */

/** A crop that leaves less than this of a photo looks soft in a list. */
const LeastShare = 0.1;

/**
 * How much larger a picture has to be, for its crop to be as large as asked. The
 * longest side of a photo isn't known yet, so it goes by the one cut off most.
 */
export function spareFor({ left, top, right, bottom }: CropParams): number {
  const [across, down] = [1 - left - right, 1 - top - bottom];
  return 1 / Math.max(LeastShare, Math.min(1, across, down));
}

/** Where a canvas as large as the crop has the photo, which is 1 by 1. */
export function placeIn(
  framing: Framing,
): readonly [number, number, number, number, number, number] {
  const { width, height } = framing.size;
  const at = (x: number, y: number) => {
    const [across, down] = frameUvOf(framing, [x, y]);
    return [across * width, down * height] as const;
  };
  const [start, right, below] = [at(0, 0), at(1, 0), at(0, 1)];
  return [
    ...([right[0] - start[0], right[1] - start[1]] as const),
    ...([below[0] - start[0], below[1] - start[1]] as const),
    ...start,
  ];
}

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new UnreadablePhoto({ message: messageOf(cause) }),
  });

function drawn(photo: ImageBitmap, crop: CropParams): OffscreenCanvas {
  const { width, height }: Size = photo;
  const framing = frameCrop({ width, height }, crop);
  const canvas = new OffscreenCanvas(framing.size.width, framing.size.height);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.setTransform(...placeIn(framing));
  context.drawImage(photo, 0, 0, 1, 1);
  return canvas;
}

/** The part of a picture that the crop leaves, the way up that it says. */
export const croppedPicture = Effect.fnUntraced(function* (
  picture: Blob,
  crop: CropParams,
) {
  const photo = yield* Effect.acquireRelease(
    attempt(() => createImageBitmap(picture)),
    (bitmap) => Effect.sync(() => bitmap.close()),
  );
  const canvas = drawn(photo, crop);
  return yield* attempt(() => canvas.convertToBlob({ type: "image/webp" }));
}, Effect.scoped);
