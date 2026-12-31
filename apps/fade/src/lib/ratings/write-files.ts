import type {
  DrawFailed,
  TooManyPixels,
  UnreadablePhoto,
  WriteMarksFailure,
} from "@shikanime-studio/images";
import type { ServiceLost } from "@shikanime-studio/std/worker-service";
import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type { PutBack } from "../photos/change-file";
import type { FileItem } from "../photos/fs";
import type { Origin, ProjectPlace } from "../projects/project-place";
import type { Rating, RatingChange } from "./ratings";
import {
  isRawType,
  packetOfMarks,
  rateJpeg,
  ratePacket,
  smallTiff,
  withRoom,
} from "@shikanime-studio/images";
import { Effect, Result } from "effect";
import { changeFile } from "../photos/change-file";
import { changeSidecar, writeSidecar } from "../photos/sidecar";
import { homeOf } from "../photos/write-access";
import { isHandle } from "../projects/place";

/**
 * Writes ratings where other photo apps look for them: into a JPEG, and into the
 * notes of the TIFF beside a RAW, which itself is never changed.
 */

export type WriteFailure =
  | ReadError
  | WriteError
  | WriteMarksFailure
  | PutBack
  | ServiceLost
  | UnreadablePhoto
  | DrawFailed
  | TooManyPixels;

/** Draws a small picture of a photo, for a TIFF that has only notes so far. */
export type DrawSmall = (
  item: FileItem,
) => Effect.Effect<Blob, ReadError | ServiceLost | UnreadablePhoto>;

const isRaw = ({ mimeType }: FileItem): boolean => isRawType(mimeType);
const isJpeg = ({ mimeType }: FileItem): boolean => mimeType === "image/jpeg";
const filesOf = (item: FileItem): readonly FileItem[] => [
  item,
  ...item.sidecars,
];

/** Whether other apps would find its rating. Else it stays in Fade. */
export const hasFileFor = (place: ProjectPlace, item: FileItem): boolean => {
  const kept = homeOf(place, item)?.kept;
  return (
    (kept !== undefined && filesOf(item).some(isJpeg)) ||
    (isHandle(kept) && filesOf(item).some(isRaw))
  );
};

const writeInside = Effect.fnUntraced(function* (
  { vfs, file }: Origin,
  change: RatingChange,
) {
  yield* changeFile(vfs, file, (bytes) => rateJpeg(bytes, change));
});

const writeBeside = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
  { change, rating, draw }: Wanted,
) {
  const isThere = yield* changeSidecar(place, item, origin, (packet) =>
    ratePacket(packet, change),
  );
  if (isThere) return;
  const packet = yield* Effect.fromResult(
    Result.flatMap(packetOfMarks(rating), withRoom),
  );
  const tiff = yield* smallTiff(yield* draw(item), packet);
  yield* writeSidecar(place, item, origin, tiff);
});

export interface Wanted {
  readonly change: RatingChange;
  /** All of the rating, for a file that Fade has to make. */
  readonly rating: Rating;
  readonly draw: DrawSmall;
}

/** Writes what changed of the rating of a photo into its files. */
export const writeRating = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  wanted: Wanted,
): Effect.fn.Return<void, WriteFailure> {
  for (const file of filesOf(item)) {
    const origin = place.originOf(file.id);
    if (!origin) continue;
    if (isJpeg(file)) yield* writeInside(origin, wanted.change);
    if (isRaw(file)) yield* writeBeside(place, item, origin, wanted);
  }
});
