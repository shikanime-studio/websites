import type { RafDataView } from "../codec/raf/raf";
import type { SensorImage } from "../codec/raf/raf-sensor";
import type { ImageSource } from "../codec/source";
import { Effect, Result } from "effect";
import { readPreview } from "../codec/preview";
import { readSensor } from "../codec/raf/raf-sensor";
import { createRawImageDataView } from "../codec/raw";
import { messageOf, UnreadablePhoto } from "../errors";

/** What the engine can draw: the only place where formats differ. */
export type PhotoSource =
  | { readonly kind: "bitmap"; readonly bitmap: ImageBitmap }
  | {
      readonly kind: "sensor";
      readonly sensor: SensorImage;
      /** How far to turn it clockwise, in quarters of a turn. */
      readonly quarterTurns: number;
    };

const OrientationTag = 0x0112;
/** EXIF orientations a camera writes; the others are mirrored. */
const QuarterTurns: Readonly<Record<number, number>> = { 3: 2, 6: 1, 8: 3 };

function quarterTurns(view: RafDataView<ArrayBuffer>): number {
  const tags = view.getJpegImage()?.getExif()?.getTagEntries() ?? [];
  const tag = tags.find(({ tagId }) => tagId === OrientationTag);
  return QuarterTurns[Number(tag?.value)] ?? 0;
}

const decode = (file: Blob): Effect.Effect<PhotoSource, UnreadablePhoto> =>
  Effect.tryPromise({
    try: () => createImageBitmap(file),
    catch: (cause) => new UnreadablePhoto({ message: messageOf(cause) }),
  }).pipe(Effect.map((bitmap) => ({ kind: "bitmap", bitmap })));

/**
 * Decode a photo. A RAF whose sensor data cannot be used, because it is
 * compressed or wider than `largestSide`, falls back to the JPEG the camera put
 * in it.
 */
export const readPhoto = Effect.fnUntraced(function* (
  source: ImageSource,
  largestSide = Infinity,
): Effect.fn.Return<PhotoSource, UnreadablePhoto> {
  const view = yield* createRawImageDataView(source);
  if (!view) return yield* decode(source.file);
  const sensor = Result.getOrNull(readSensor(view));
  if (sensor && Math.max(sensor.width, sensor.height) <= largestSide) {
    return { kind: "sensor", sensor, quarterTurns: quarterTurns(view) };
  }
  return yield* Effect.flatMap(readPreview(source), decode);
});
