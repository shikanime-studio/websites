import { Stream } from "effect";

type Bytes = Uint8Array<ArrayBuffer>;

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
        for (let at = 0; at < chunk.length; ) {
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
