import type { Marks, MarksFailure, Noted } from "@shikanime-studio/images";
import type { ReadError } from "@shikanime-studio/vfs";
import type { FileItem } from "../photos/fs";
import type { RatingChange, RatingChanges } from "./ratings";
import { readNoted, readSidecarMarks } from "@shikanime-studio/images";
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
const orElse = <A, E>(name: string, read: Effect.Effect<A, E>, none: A) =>
  read.pipe(
    Effect.tapError((error) =>
      Effect.logWarning(`Could not read how ${name} was rated:`, error),
    ),
    Effect.orElseSucceed(() => none),
  );

/** Photos looked at once, each with the files beside it. */
const Concurrency = 8;

const notedIn = Effect.fnUntraced(function* (photo: FileItem) {
  const { mimeType, name, read, sidecars } = photo;
  const { marks, takenAt } = yield* orElse<Noted, MarksFailure | ReadError>(
    name,
    Effect.flatMap(read, (file) => readNoted({ file, mimeType })),
    { marks: {} },
  );
  const sidecar = sidecars.find(isSidecar);
  if (!sidecar) return { rating: marks, takenAt };
  const beside = yield* orElse<Marks, MarksFailure | ReadError>(
    sidecar.name,
    Effect.flatMap(sidecar.read, readSidecarMarks),
    {},
  );
  return { rating: ratingOf(mimeType, marks, beside), takenAt };
});

/** What the files of photos say, by the keys of those. */
export interface Found {
  readonly ratings: RatingChanges;
  /** When they were taken, in milliseconds, for those that say it. */
  readonly times: ReadonlyMap<string, number>;
}

export const findNoted = (photos: readonly FileItem[]): Effect.Effect<Found> =>
  Effect.forEach(
    photos,
    (photo) =>
      Effect.map(notedIn(photo), (noted) => [photo.key, noted] as const),
    { concurrency: Concurrency },
  ).pipe(
    Effect.map((all) => ({
      ratings: new Map(all.map(([key, { rating }]) => [key, rating])),
      times: new Map(
        all.flatMap(([key, { takenAt }]) =>
          takenAt === undefined ? [] : [[key, takenAt] as const],
        ),
      ),
    })),
  );
