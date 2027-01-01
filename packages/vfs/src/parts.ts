import { Schema, Stream } from "effect";

/** How a file goes to a server that keeps files. */

type Bytes = Uint8Array<ArrayBuffer>;

const MiB = 1024 ** 2;
/** Bytes in every part but the last. R2 wants at least 5 MiB. */
export const PartSize = 8 * MiB;

export const partCount = (size: number): number => Math.ceil(size / PartSize);

/** How long this part of a file of `size` bytes has to be. */
export const partLength = (size: number, part: number): number =>
  Math.max(0, Math.min(PartSize, size - part * PartSize));

const Size = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** What the parts become: a new file, or other contents of one. */
export const UploadSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("create"),
    folder: Schema.String,
    name: Schema.String,
    size: Size,
  }),
  Schema.Struct({
    kind: Schema.Literal("replace"),
    id: Schema.String,
    over: Schema.optional(Schema.String),
    size: Size,
  }),
]);
export type Upload = typeof UploadSchema.Type;

/** The same bytes, copied only when their memory is shared with a worker. */
export const ownBytes = ({
  buffer,
  byteOffset,
  byteLength,
}: Uint8Array): Bytes =>
  buffer instanceof ArrayBuffer
    ? new Uint8Array(buffer, byteOffset, byteLength)
    : new Uint8Array(buffer, byteOffset, byteLength).slice();

/** The same bytes, in parts of the size that a drive takes. */
export const inParts = <E>(
  bytes: Stream.Stream<Bytes, E>,
  size: number,
): Stream.Stream<Bytes, E> =>
  Stream.suspend(() => {
    let part: Bytes = new Uint8Array();
    let filled = 0;
    return bytes.pipe(
      Stream.flatMap((chunk) => {
        const full: Bytes[] = [];
        for (let at = 0; at < chunk.length;) {
          if (filled === 0) part = new Uint8Array(size);
          const taken = chunk.subarray(at, at + size - filled);
          part.set(taken, filled);
          filled += taken.length;
          at += taken.length;
          if (filled === size) {
            full.push(part);
            filled = 0;
          }
        }
        return Stream.fromIterable(full);
      }),
      // Only at a true end: when the bytes are cut off, the rest is not a part.
      Stream.concat(
        Stream.suspend(() =>
          filled > 0 ? Stream.succeed(part.slice(0, filled)) : Stream.empty,
        ),
      ),
    );
  });
