import type { ByteRange } from "./file-view";
import type { ImageSource } from "./source";
import { Effect } from "effect";
import { messageOf, UnreadablePhoto } from "../errors";
import { CfaLength, RafDataView } from "./raf/raf";

/** Reads a part of a file, wherever that file is. */
export type ReadRange<E = UnreadablePhoto> = (
  range: ByteRange,
) => Effect.Effect<Blob, E>;

/** Up to the last offset in the header of a RAF. */
const HeaderLength = CfaLength + 4;

const unreadable = (cause: unknown) =>
  new UnreadablePhoto({ message: messageOf(cause) });

/**
 * The JPEG that the camera put in a RAF. It takes two small reads, so the
 * tens of megabytes of sensor data are never loaded.
 */
export const readRafPreview = Effect.fnUntraced(function* <E>(
  read: ReadRange<E>,
): Effect.fn.Return<Blob, E | UnreadablePhoto> {
  const head = yield* read({ start: 0, end: HeaderLength });
  const bytes = yield* Effect.tryPromise({
    try: () => head.arrayBuffer(),
    catch: unreadable,
  });
  const range =
    bytes.byteLength === HeaderLength
      ? new RafDataView(bytes).getJpegRange()
      : null;
  const jpeg = range && (yield* read(range));
  if (!range || jpeg?.size !== range.end - range.start) {
    const message = "This RAF has no image that can be read";
    return yield* new UnreadablePhoto({ message });
  }
  return jpeg.slice(0, jpeg.size, "image/jpeg");
});

/**
 * What the browser can draw: the JPEG inside a RAW file, and any other file as
 * it is. Neither is copied into memory.
 */
export const readPreview = ({
  file,
  mimeType,
}: ImageSource): Effect.Effect<Blob, UnreadablePhoto> =>
  mimeType === "image/x-fujifilm-raf"
    ? readRafPreview(({ start, end }) =>
        Effect.sync(() => file.slice(start, end)),
      )
    : Effect.succeed(file);

export type { UnreadablePhoto };
