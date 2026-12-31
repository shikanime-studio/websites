import type { Incoming, Storage } from "./storage";
import { Unavailable } from "@shikanime-studio/vfs";
import { PartSize } from "@shikanime-studio/vfs/server";
import { Effect, Stream } from "effect";
import { attempt } from "./attempt";
import { MostParts } from "./storage";

/** The studio's own storage: a bucket of R2, which writes each content once. */

const keyOf = (id: string): string => `contents/${id}`;

/** Only when there is nothing yet: a content never changes. */
const ifNew = new Headers({ "if-none-match": "*" });

/** An earlier try may have got this far, which is fine. */
const unlessThere =
  (bucket: R2Bucket, key: string, size: number) => async (cause: unknown) => {
    if ((await bucket.head(key))?.size !== size) throw cause;
  };

/** Only what fits in one part has no session. */
const fillAtOnce = (
  bucket: R2Bucket,
  { id, size }: Incoming,
  bytes: Uint8Array,
) =>
  size > PartSize
    ? Effect.fail(new Unavailable({ message: "It was not begun to the end." }))
    : Effect.as(
        attempt(() => bucket.put(keyOf(id), bytes, { onlyIf: ifNew })),
        "",
      );

const fillPart = (there: R2MultipartUpload, part: number, bytes: Uint8Array) =>
  Effect.map(
    // They count from 1 at R2.
    attempt(() => there.uploadPart(part + 1, bytes)),
    ({ etag }) => etag,
  );

const complete = async (
  bucket: R2Bucket,
  { id, size, session }: Incoming,
  parts: readonly string[],
) => {
  const key = keyOf(id);
  if (size === 0) {
    await bucket.put(key, new Uint8Array(), { onlyIf: ifNew });
  } else if (session !== null) {
    await bucket
      .resumeMultipartUpload(key, session)
      .complete(parts.map((etag, at) => ({ partNumber: at + 1, etag })))
      .catch(unlessThere(bucket, key, size));
  }
  return null;
};

const streamOf = ({ body }: R2ObjectBody) =>
  Stream.fromReadableStream({
    evaluate: () => body,
    onError: () => new Unavailable({ message: "The file was cut off." }),
  });

export const r2Storage = (bucket: R2Bucket): Storage => ({
  largest: MostParts * PartSize,
  together: 3,
  room: null,
  // What fits in one part goes in one request.
  open: ({ id, size }) =>
    size <= PartSize
      ? Effect.succeed(null)
      : Effect.map(
          attempt(() => bucket.createMultipartUpload(keyOf(id))),
          ({ uploadId }) => uploadId,
        ),
  fill: (file, part, bytes) =>
    file.session === null
      ? fillAtOnce(bucket, file, bytes)
      : fillPart(
          bucket.resumeMultipartUpload(keyOf(file.id), file.session),
          part,
          bytes,
        ),
  finish: (file, parts) => attempt(() => complete(bucket, file, parts)),
  giveUp: ({ id, session }) =>
    session === null
      ? Effect.void
      : attempt(() =>
          bucket
            .resumeMultipartUpload(keyOf(id), session)
            .abort()
            // It was finished, or R2 forgot it.
            .catch(() => {}),
        ),
  read: ({ id }, range) =>
    Effect.map(
      attempt(() => bucket.get(keyOf(id), { range })),
      (object) => object && streamOf(object),
    ),
  erase: (contents) =>
    attempt(() => bucket.delete(contents.map(({ id }) => keyOf(id)))),
});
