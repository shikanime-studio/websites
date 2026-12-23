import { Effect } from "effect";
import { messageOf, UnreadablePhoto } from "../errors";

/** The smallest thing the readers need from a photo on disk. */
export interface ImageSource {
  readonly file: Blob;
  readonly mimeType: string | undefined;
}

/** Fails when the file was moved, deleted or changed since it was picked. */
export const readBytes = (
  file: Blob,
): Effect.Effect<ArrayBuffer, UnreadablePhoto> =>
  Effect.tryPromise({
    try: () => file.arrayBuffer(),
    catch: (cause) => new UnreadablePhoto({ message: messageOf(cause) }),
  });
