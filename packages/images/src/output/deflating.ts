import type { Bytes } from "./bytes";
import { Effect, Stream } from "effect";
import { DrawFailed, messageOf } from "../errors";

const failed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

/** One piece of zlib data that is being written. */
function openPiece() {
  const { readable, writable } = new CompressionStream("deflate");
  const writer = writable.getWriter();
  const collecting = new Response(readable).blob();
  // Heard of when it ends, or not at all when the writing failed before.
  collecting.catch(() => {});
  return {
    write: (bytes: Bytes) => writer.write(bytes),
    end: async () => {
      await writer.close();
      return collecting;
    },
    abort: () => writer.abort().catch(() => {}),
  };
}

/**
 * Several pieces of zlib data that are written side by side, without holding
 * what goes in. Each item of the stream has the next bytes of every piece.
 */
export const deflatingEach = <E>(
  stream: Stream.Stream<readonly Bytes[], E>,
  count: number,
): Effect.Effect<readonly Blob[], DrawFailed | E> =>
  Effect.suspend(() => {
    const pieces = Array.from({ length: count }, openPiece);
    const all = <A>(run: (piece: (typeof pieces)[number], at: number) => A) =>
      Effect.tryPromise({
        try: () => Promise.all(pieces.map(run)),
        catch: failed,
      });
    return stream.pipe(
      Stream.runForEach((parts) =>
        all((piece, at) => {
          const bytes = parts[at];
          return bytes && piece.write(bytes);
        }),
      ),
      Effect.andThen(all((piece) => piece.end())),
      Effect.onError(() =>
        Effect.promise(() => Promise.all(pieces.map((piece) => piece.abort()))),
      ),
    );
  });

/** A stream as one piece of zlib data. */
export const deflating = <E>(
  stream: Stream.Stream<Bytes, E>,
): Effect.Effect<Blob, DrawFailed | E> =>
  deflatingEach(
    Stream.map(stream, (bytes) => [bytes]),
    1,
  ).pipe(Effect.map((pieces) => new Blob([...pieces])));
