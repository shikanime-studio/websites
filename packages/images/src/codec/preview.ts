import type { EmbeddedJpeg, FindJpeg } from "./embedded-jpeg";
import type { ByteRange } from "./file-view";
import type { ImageSource } from "./source";
import { Effect } from "effect";
import { messageOf, UnreadablePhoto } from "../errors";
import { findArwJpeg } from "./arw/arw-preview";
import { headWith, Upright } from "./embedded-jpeg";
import { JpegDataView } from "./img";
import { findRafJpeg } from "./raf/raf-preview";

/** Reads a part of a file, wherever that file is. */
export type ReadRange<E = UnreadablePhoto> = (
  range: ByteRange,
) => Effect.Effect<Blob, E>;

/** How to find the JPEG in the RAW files that can be opened. */
const Finders: Readonly<Record<string, FindJpeg>> = {
  "image/x-fujifilm-raf": findRafJpeg,
  "image/x-sony-arw": findArwJpeg,
};

const viewOf = (blob: Blob): Effect.Effect<DataView, UnreadablePhoto> =>
  Effect.tryPromise({
    try: async () => new DataView(await blob.arrayBuffer()),
    catch: (cause) => new UnreadablePhoto({ message: messageOf(cause) }),
  });

/** The EXIF of a JPEG comes first, within this many bytes. */
const ExifWithin = 1 << 16;

const saysOrientation = (view: DataView): boolean => {
  const { buffer, byteOffset, byteLength } = view;
  return new JpegDataView(buffer, byteOffset, byteLength).getExif() !== null;
};

/** The JPEG with its orientation in it, unless it has its own EXIF. */
const turned = Effect.fnUntraced(function* (
  jpeg: Blob,
  { orientation = Upright }: EmbeddedJpeg,
): Effect.fn.Return<Blob, UnreadablePhoto> {
  if (orientation === Upright) return jpeg;
  if (saysOrientation(yield* viewOf(jpeg.slice(0, ExifWithin)))) return jpeg;
  return new Blob([headWith(orientation), jpeg.slice(2)]);
});

/**
 * The JPEG that the camera put in a RAW file of this type. It takes a few small
 * reads, so the tens of megabytes of sensor data are never loaded.
 */
export const readRawPreview = Effect.fnUntraced(function* <E>(
  mimeType: string,
  read: ReadRange<E>,
): Effect.fn.Return<Blob, E | UnreadablePhoto> {
  const find = Finders[mimeType];
  const found = find
    ? yield* find((range) => Effect.flatMap(read(range), viewOf))
    : null;
  const jpeg = found && (yield* read(found));
  if (!found || jpeg?.size !== found.end - found.start) {
    const message = "This RAW file has no image that can be read";
    return yield* new UnreadablePhoto({ message });
  }
  const upright = yield* turned(jpeg, found);
  return upright.slice(0, upright.size, "image/jpeg");
});

/** Whether a file of this type holds a JPEG to show in its place. */
export const isRawType = (mimeType: string | undefined): mimeType is string =>
  mimeType !== undefined && Object.hasOwn(Finders, mimeType);

/**
 * What the browser can draw: the JPEG inside a RAW file, and any other file as
 * it is. Neither is copied into memory.
 */
export const readPreview = ({
  file,
  mimeType,
}: ImageSource): Effect.Effect<Blob, UnreadablePhoto> =>
  isRawType(mimeType)
    ? readRawPreview(mimeType, ({ start, end }) =>
        Effect.sync(() => file.slice(start, end)),
      )
    : Effect.succeed(file);

export type { UnreadablePhoto };
