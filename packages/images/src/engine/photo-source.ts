import type { ImageDataView } from "../codec/img";
import type { SensorImage, SensorProblem } from "../codec/sensor/sensor";
import type { ImageSource } from "../codec/source";
import { Effect, Result } from "effect";
import { OrientationTagId } from "../codec/exif/exif";
import { readPreview } from "../codec/preview";
import { openRawImage } from "../codec/raw";
import { messageOf, UnreadablePhoto } from "../errors";

/**
 * Why a RAW photo is shown with less than its file holds. `lens`: only what the
 * camera says of the lens makes no sense. In all other cases, the JPEG that the
 * camera made stands in for the sensor data: these are damaged, in a form that
 * is not known here, or too large for the GPU.
 */
export const Shortfalls = ["damaged", "lens", "large", "unknown"] as const;
export type Shortfall = (typeof Shortfalls)[number];

interface MaybeLess {
  readonly shortfall?: Shortfall | undefined;
}

/** What the engine can draw: the only place where formats differ. */
export type PhotoSource =
  | (MaybeLess & { readonly kind: "bitmap"; readonly bitmap: ImageBitmap })
  | (MaybeLess & {
      readonly kind: "sensor";
      readonly sensor: SensorImage;
      /** How far to turn it clockwise, in quarters of a turn. */
      readonly quarterTurns: number;
    });

/** EXIF orientations a camera writes; the others are mirrored. */
const QuarterTurns: Readonly<Record<number, number>> = { 3: 2, 6: 1, 8: 3 };

function quarterTurns(view: ImageDataView): number {
  const tags = view.getExif()?.getTagEntries() ?? [];
  const tag = tags.find(({ tagId }) => tagId === OrientationTagId);
  return QuarterTurns[Number(tag?.value)] ?? 0;
}

const decode = (
  file: Blob,
  shortfall?: Shortfall,
): Effect.Effect<PhotoSource, UnreadablePhoto> =>
  Effect.tryPromise({
    // What can be seen through keeps its colors: WebGL takes them as they are.
    try: () => createImageBitmap(file, { premultiplyAlpha: "none" }),
    catch: (cause) => new UnreadablePhoto({ message: messageOf(cause) }),
  }).pipe(Effect.map((bitmap) => ({ kind: "bitmap", bitmap, shortfall })));

/** What a problem with the sensor data comes down to for who looks at it. */
export const shortfallOf: Readonly<Record<SensorProblem, Shortfall>> = {
  malformed: "damaged",
  ...{ compressed: "unknown", diagonal: "unknown" },
};

/**
 * Decode a photo. A RAW file whose sensor data cannot be used, because they are
 * damaged, compressed in an unknown way or wider than `largestSide`, falls back
 * to the JPEG the camera put in it, and the source says so.
 */
export const readPhoto = Effect.fnUntraced(function* (
  source: ImageSource,
  largestSide = Infinity,
): Effect.fn.Return<PhotoSource, UnreadablePhoto> {
  const raw = yield* openRawImage(source);
  if (!raw) return yield* decode(source.file);
  const read = raw.readSensor();
  if (Result.isSuccess(read)) {
    const sensor = read.success;
    if (Math.max(sensor.width, sensor.height) <= largestSide) {
      return {
        ...{ kind: "sensor", sensor, quarterTurns: quarterTurns(raw.view) },
        shortfall: sensor.isLensDamaged ? "lens" : undefined,
      };
    }
  }
  const shortfall = Result.isSuccess(read)
    ? "large"
    : shortfallOf[read.failure];
  const jpeg = yield* readPreview(source);
  return yield* decode(jpeg, shortfall);
});
