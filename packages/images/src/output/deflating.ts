import type { Bytes } from "./bytes";
import { Effect, Stream } from "effect";
import { DrawFailed, messageOf } from "../errors";

const failed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

/** A stream as one piece of zlib data, without holding what goes in. */
export const deflating = <E>(
  stream: Stream.Stream<Bytes, E>,
): Effect.Effect<Blob, DrawFailed | E> =>
  Effect.suspend(() => {
    const { readable, writable } = new CompressionStream("deflate");
    const writer = writable.getWriter();
    const collecting = new Response(readable).blob();
    // Heard of below, or not at all when the writing failed before.
    collecting.catch(() => {});
    return stream.pipe(
      Stream.runForEach((bytes) =>
        Effect.tryPromise({ try: () => writer.write(bytes), catch: failed }),
      ),
      Effect.andThen(
        Effect.tryPromise({
          try: async () => {
            await writer.close();
            return collecting;
          },
          catch: failed,
        }),
      ),
      Effect.onError(() =>
        Effect.promise(() => writer.abort().catch(() => {})),
      ),
    );
  });
