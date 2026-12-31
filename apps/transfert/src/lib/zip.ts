import { Zip } from "@shikanime-studio/std";
import { freeName } from "@shikanime-studio/vfs";
import { Effect, Schema, Stream } from "effect";

/** What was stored can't be read. */
class Unread extends Schema.TaggedError<Unread>()("Unread", {
  name: Schema.String,
  cause: Schema.Defect(),
}) {}

export interface ZippedFile {
  readonly name: string;
  /** What is in it, or null when it is not there after all. */
  readonly open: () => Promise<ReadableStream<Uint8Array> | null>;
}

/** A file under a name that is not taken, or nothing when it is not there. */
const entryOf = ({ name, open }: ZippedFile, taken: Set<string>) =>
  Effect.gen(function* () {
    const unread = (cause: unknown) => new Unread({ name, cause });
    const contents = yield* Effect.tryPromise({ try: open, catch: unread });
    if (!contents) return Stream.empty;
    const free = freeName(name, taken);
    taken.add(free);
    return Stream.make({
      name: free,
      contents: Stream.fromReadableStream({
        evaluate: () => contents,
        onError: unread,
      }),
    });
  });

/**
 * The files as one zip, made while it is sent: together they can be larger than
 * the memory of a Worker. Each is opened when its turn comes.
 */
export function zipOf(
  files: readonly ZippedFile[],
): ReadableStream<Uint8Array> {
  const taken = new Set<string>();
  const entries = Stream.fromIterable(files).pipe(
    Stream.flatMap((file) => Stream.unwrap(entryOf(file, taken))),
  );
  return Stream.toReadableStream(Zip.write(entries));
}
