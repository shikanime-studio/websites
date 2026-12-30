import type { Marks } from "@shikanime-studio/images";
import type { FileItem } from "../photos/fs";
import type { RatingChange, RatingChanges } from "./ratings";
import { readMarks, readSidecarMarks } from "@shikanime-studio/images";
import { Effect } from "effect";
import { isSidecar } from "../photos/fs";

/** What other apps wrote about photos, in the files or beside them. */

const Raw = /^image\/x-/;

/**
 * What of the two to go by. An app that leaves a RAW alone writes beside it, so
 * that is the latest word. A JPEG says it itself, but for the zero stars that
 * cameras write into every photo.
 */
export function ratingOf(
  mimeType: string | undefined,
  inside: Marks,
  beside: Marks,
): RatingChange {
  if (Raw.test(mimeType ?? "")) return { ...inside, ...beside };
  const { stars, ...others } = inside;
  return { ...inside, ...beside, ...others, ...(stars && { stars }) };
}

/** One that is damaged says nothing, and is left alone. */
const orNone = <E>(name: string, marks: Effect.Effect<Marks, E>) =>
  marks.pipe(
    Effect.tapError((error) =>
      Effect.logWarning(`Could not read how ${name} was rated:`, error),
    ),
    Effect.orElseSucceed((): Marks => ({})),
  );

/** Photos looked at once, each with the files beside it. */
const Concurrency = 8;

const ratingIn = Effect.fnUntraced(function* (photo: FileItem) {
  const { mimeType, read, sidecars } = photo;
  const inside = yield* orNone(
    photo.name,
    Effect.flatMap(read, (file) => readMarks({ file, mimeType })),
  );
  const sidecar = sidecars.find(isSidecar);
  if (!sidecar) return inside;
  const beside = Effect.flatMap(sidecar.read, readSidecarMarks);
  return ratingOf(mimeType, inside, yield* orNone(sidecar.name, beside));
});

/** What the files say, by the keys of the photos. */
export const findRatings = (
  photos: readonly FileItem[],
): Effect.Effect<RatingChanges> =>
  Effect.forEach(
    photos,
    (photo) =>
      Effect.map(ratingIn(photo), (rating) => [photo.key, rating] as const),
    { concurrency: Concurrency },
  ).pipe(Effect.map((found) => new Map(found)));
