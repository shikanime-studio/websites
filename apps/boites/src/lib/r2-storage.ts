import type { Storage } from "./storage";
import { Unavailable } from "@shikanime-studio/vfs";
import { PartSize } from "@shikanime-studio/vfs/drive";
import { Effect, Stream } from "effect";
import { attempt } from "./attempt";

/** The studio's own storage: a bucket of R2, which writes each content once. */

const keyOf = (id: string): string => `contents/${id}`;

/** R2 takes no more, which is about 80 GB. */
const MostParts = 10_000;

/** Only when there is nothing yet: a content never changes. */
const ifNew = new Headers({ "if-none-match": "*" });

export const r2Storage = (bucket: R2Bucket): Storage => ({
  largest: MostParts * PartSize,
  // What fits in one part goes in one request.
  open: ({ id, size }) =>
    size <= PartSize
      ? Effect.succeed(null)
      : Effect.map(
          attempt(() => bucket.createMultipartUpload(keyOf(id))),
          ({ uploadId }) => uploadId,
        ),
  fill: ({ id, size, session }, part, bytes) => {
    if (session !== null) {
      const there = bucket.resumeMultipartUpload(keyOf(id), session);
      return Effect.map(
        // They count from 1 at R2.
        attempt(() => there.uploadPart(part + 1, bytes)),
        ({ etag }) => etag,
      );
    }
    return size > PartSize
      ? Effect.fail(
          new Unavailable({ message: "It was not begun to the end." }),
        )
      : Effect.as(
          attempt(() => bucket.put(keyOf(id), bytes, { onlyIf: ifNew })),
          "",
        );
  },
  finish: ({ id, size, session }, parts) =>
    attempt(async () => {
      const key = keyOf(id);
      if (size === 0) {
        await bucket.put(key, new Uint8Array(), { onlyIf: ifNew });
      } else if (session !== null) {
        await bucket
          .resumeMultipartUpload(key, session)
          .complete(parts.map((etag, at) => ({ partNumber: at + 1, etag })))
          .catch(async (cause: unknown) => {
            // An earlier try may have got this far.
            if ((await bucket.head(key))?.size !== size) throw cause;
          });
      }
    }),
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
  read: (id, range) =>
    Effect.map(
      attempt(() => bucket.get(keyOf(id), { range })),
      (object) =>
        object &&
        Stream.fromReadableStream({
          evaluate: () => object.body,
          onError: () => new Unavailable({ message: "The file was cut off." }),
        }),
    ),
  erase: (ids) => attempt(() => bucket.delete(ids.map(keyOf))),
});
