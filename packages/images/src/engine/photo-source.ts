import type { RafDataView } from "../codec/raf";
import type { SensorImage } from "../codec/raf-sensor";
import { RafDataView as RafView } from "../codec/raf";
import { readSensor } from "../codec/raf-sensor";

/** What the engine can draw: the only place where formats differ. */
export type PhotoSource =
  | { readonly kind: "bitmap"; readonly bitmap: ImageBitmap }
  | {
      readonly kind: "sensor";
      readonly sensor: SensorImage;
      /** How far to turn it clockwise, in quarters of a turn. */
      readonly quarterTurns: number;
    };

const RafType = "image/x-fujifilm-raf";

const OrientationTag = 0x0112;
/** EXIF orientations a camera writes; the others are mirrored. */
const QuarterTurns: Readonly<Record<number, number>> = { 3: 2, 6: 1, 8: 3 };

function quarterTurns(view: RafDataView<ArrayBuffer>): number {
  const tags = view.getJpegImage()?.getExif()?.getTagEntries() ?? [];
  const tag = tags.find(({ tagId }) => tagId === OrientationTag);
  return QuarterTurns[Number(tag?.value)] ?? 0;
}

/**
 * Decode a photo. A RAF whose sensor data cannot be used, because it is
 * compressed or wider than `largestSide`, falls back to the JPEG the camera put
 * in it.
 */
export async function readPhoto(
  file: Blob,
  mimeType: string | undefined,
  largestSide = Infinity,
): Promise<PhotoSource> {
  if (mimeType !== RafType) {
    return { kind: "bitmap", bitmap: await createImageBitmap(file) };
  }
  const view = new RafView(await file.arrayBuffer());
  const result = readSensor(view);
  if (
    result.ok &&
    Math.max(result.image.width, result.image.height) <= largestSide
  ) {
    return {
      kind: "sensor",
      sensor: result.image,
      quarterTurns: quarterTurns(view),
    };
  }
  const jpeg = view.getJpegImage();
  if (!jpeg) throw new Error("This RAF has no image that can be read");
  const blob = new Blob([jpeg], { type: "image/jpeg" });
  return { kind: "bitmap", bitmap: await createImageBitmap(blob) };
}
