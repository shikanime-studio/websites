import type {
  Details,
  SaidDetails,
  WriteMarksFailure,
} from "@shikanime-studio/images";
import type { ReadError } from "@shikanime-studio/vfs";
import type { FileItem } from "../photos/fs";
import type { Origin, ProjectPlace } from "../projects/project-place";
import type { DrawSmall, WriteFailure } from "../ratings/write-files";
import type { ChangeDetails } from "./changes";
import {
  canHoldDetails,
  changed,
  detailsOfPacket,
  emptyPacket,
  NoDetails,
  putDetailsInPacket,
  putDetailsInPhoto,
  smallTiff,
  withRoom,
} from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Effect, Result } from "effect";
import { PAGE_POLICY } from "../config";
import { changeFile } from "../photos/change-file";
import { isPhoto } from "../photos/fs";
import { changeSidecar, readSidecar, writeSidecar } from "../photos/sidecar";

/**
 * What a photo says in words, and when and where it was taken. It goes inside
 * where the format has room for it. For a RAW, which nothing here writes into,
 * and a photo whose notes are damaged, it goes into the TIFF beside it, which
 * counts for more than what is inside.
 */

/** Nothing for a photo without one, or whose TIFF is not for Fade to read. */
const saidBeside = (place: ProjectPlace, item: FileItem, origin: Origin) =>
  readSidecar(place, item, origin).pipe(
    Effect.flatMap((packet) =>
      packet
        ? Effect.fromResult(detailsOfPacket(packet))
        : Effect.succeed<SaidDetails>({}),
    ),
    Effect.tapError((error) =>
      Effect.logWarning(`Could not read what is beside ${item.name}:`, error),
    ),
    Effect.orElseSucceed((): SaidDetails => ({})),
  );

export const readAllDetails = Effect.fnUntraced(function* (
  place: ProjectPlace | null,
  item: FileItem,
) {
  const reader = yield* PhotoReader;
  const file = yield* item.read;
  const inside = yield* reader.details({ file, mimeType: item.mimeType }).pipe(
    // What someone says about it still has a place beside it.
    Effect.catchTag("UnreadablePhoto", (error) =>
      Effect.as(
        Effect.logWarning(`Could not read what ${item.name} says:`, error),
        {} satisfies SaidDetails,
      ),
    ),
  );
  const origin = place?.originOf(item.id);
  const beside =
    place && origin ? yield* saidBeside(place, item, origin) : undefined;
  return { ...NoDetails, ...inside, ...beside } satisfies Details;
});

const isDamaged = (error: unknown): error is WriteMarksFailure =>
  error instanceof Object &&
  "_tag" in error &&
  (error._tag === "NotesDamaged" || error._tag === "XmpDamaged");

type Inside = "written" | "refused";

/** Told before the file is opened, which takes long for a RAW. */
const hasRoom = ({ mimeType, size }: FileItem): boolean =>
  canHoldDetails(mimeType) && size <= PAGE_POLICY.effort.written;

/** Answers whether the photo could take it. */
const writeInside = (
  { vfs, file }: Origin,
  { mimeType }: FileItem,
  said: SaidDetails,
): Effect.Effect<Inside, WriteFailure> =>
  changeFile(vfs, file, (bytes) =>
    putDetailsInPhoto({ bytes, mimeType }, said),
  ).pipe(
    Effect.as<Inside>("written"),
    Effect.catchIf(isDamaged, (error) =>
      Effect.as(
        Effect.logWarning("The photo can't hold its details:", error),
        "refused" as const,
      ),
    ),
  );

const packetWithDetails = (said: SaidDetails) =>
  Result.gen(function* () {
    const change = yield* putDetailsInPacket(emptyPacket, said);
    return yield* withRoom(change ? changed(emptyPacket, change) : emptyPacket);
  });

const writeBeside = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
  { said, draw }: Wanted,
): Effect.fn.Return<void, WriteFailure> {
  const isThere = yield* changeSidecar(place, item, origin, (packet) =>
    putDetailsInPacket(packet, said),
  );
  if (isThere) return;
  const packet = yield* Effect.fromResult(packetWithDetails(said));
  const tiff = yield* smallTiff(yield* draw(item), packet);
  yield* writeSidecar(place, item, origin, tiff);
});

interface Wanted {
  readonly said: SaidDetails;
  readonly draw: DrawSmall;
}

/** What was written beside it before would hide what is inside. */
const isHidden = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
  said: SaidDetails,
) {
  const beside = yield* saidBeside(place, item, origin);
  return Object.keys(said).some((key) => key in beside);
});

/** A photo, and how to draw it small where it gets a TIFF. */
export interface ToWrite {
  readonly place: ProjectPlace;
  readonly item: FileItem;
  readonly draw: DrawSmall;
}

/** Writes a change into the files of a photo. */
export const writeDetails = Effect.fnUntraced(function* (
  { place, item, draw }: ToWrite,
  change: ChangeDetails,
): Effect.fn.Return<void, WriteFailure | ReadError, PhotoReader> {
  const said = change(yield* readAllDetails(place, item));
  const written: Inside[] = [];
  for (const file of [item, ...item.sidecars].filter(isPhoto)) {
    const origin = place.originOf(file.id);
    if (!origin) continue;
    written.push(
      hasRoom(file) ? yield* writeInside(origin, file, said) : "refused",
    );
  }
  const origin = place.originOf(item.id);
  if (!origin) return;
  if (
    written.includes("refused") ||
    (yield* isHidden(place, item, origin, said))
  ) {
    yield* writeBeside(place, item, origin, { said, draw });
  }
});
