import type { UnreadablePhoto, XmpDamaged } from "../../errors";
import type { NotesLimits } from "../../usual";
import type { ImageSource } from "../source";
import type { JpegNotes } from "./jpeg-notes";
import type { Marks } from "./marks";
import { Effect, Result } from "effect";
import { NotesDamaged } from "../../errors";
import { usualNotes } from "../../usual";
import { detailsInXmp } from "../details/details";
import { DateTimeOriginalTagId, ExifDataView } from "../exif/exif";
import { readPreview } from "../preview";
import { readBytes } from "../source";
import { notesOfJpeg } from "./jpeg-notes";
import { eitherMarks, marksOfExif, marksOfXmp } from "./marks";
import { xmpOfTiff } from "./tiff-notes";
import { decodeXmp, parseXmp } from "./xmp";

/**
 * Finds the marks in a photo and beside it, and reads no more than it needs. A
 * photo whose notes don't fit together says nothing.
 */

const TakenPattern = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/;

/** Cameras say it without a time zone, so it is taken for the one of here. */
function timeOf(text: string): number | undefined {
  const parts = TakenPattern.exec(text)?.slice(1).map(Number);
  if (!parts) return undefined;
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] =
    parts;
  // A clock that was never set says zeros.
  if (year === 0 || month === 0 || day === 0) return undefined;
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}

const tagsOf = (exif: JpegNotes["exif"]): ReadonlyMap<number, unknown> =>
  new Map(
    // A copy, as an EXIF of its own starts at zero.
    (exif
      ? new ExifDataView(exif.body.slice().buffer).getTagEntries()
      : []
    ).map(({ tagId, value }) => [tagId, value]),
  );

/** When a photo was taken, in milliseconds, if the camera says so. */
export function takenAtOf({
  exif,
}: Pick<JpegNotes, "exif">): number | undefined {
  const text = tagsOf(exif).get(DateTimeOriginalTagId);
  return typeof text === "string" ? timeOf(text) : undefined;
}

/**
 * XMP goes before EXIF: an app that only knows XMP, such as Lightroom, leaves
 * the stars that were in EXIF as they are.
 */
export function marksOfJpeg({
  xmp,
  exif,
}: Pick<JpegNotes, "exif" | "xmp">): Result.Result<Marks, XmpDamaged> {
  const inExif = marksOfExif(tagsOf(exif));
  if (!xmp) return Result.succeed(inExif);
  return Result.map(Result.flatMap(decodeXmp(xmp.body), marksOfXmp), (inXmp) =>
    eitherMarks(inXmp, inExif),
  );
}

/** The notes of a JPEG, of which no more is read than is needed. */
export const notesIn = Effect.fnUntraced(function* (
  file: Blob,
  { first, most }: NotesLimits,
): Effect.fn.Return<JpegNotes, UnreadablePhoto | NotesDamaged> {
  for (let size = first; ; size *= 4) {
    const bytes = yield* readBytes(file.slice(0, size));
    const notes = yield* Effect.fromResult(notesOfJpeg(new Uint8Array(bytes)));
    if (notes) return notes;
    if (size >= file.size || size >= most) {
      return yield* new NotesDamaged({ reason: "Its notes don't end" });
    }
  }
});

const inJpeg = Effect.fnUntraced(function* (
  file: Blob,
  limits: NotesLimits,
): Effect.fn.Return<Noted, MarksFailure> {
  const notes = yield* notesIn(file, limits);
  const marks = yield* Effect.fromResult(marksOfJpeg(notes));
  const takenAt = takenAtOf(notes);
  return { marks, ...(takenAt !== undefined && { takenAt }) };
});

const Fuji = "image/x-fujifilm-raf";

export type MarksFailure = UnreadablePhoto | NotesDamaged | XmpDamaged;

/** What is read in one go, as opening each file of a large folder takes long. */
export interface Noted {
  readonly marks: Marks;
  readonly takenAt?: number;
}

/** What is noted inside of a photo. Nothing where Fade can't look into it. */
export const readNoted = (
  source: ImageSource,
  limits: NotesLimits = usualNotes,
): Effect.Effect<Noted, MarksFailure> =>
  source.mimeType === "image/jpeg" || source.mimeType === Fuji
    ? // A camera writes the stars it was given into the JPEG of its RAW.
      Effect.flatMap(readPreview(source), (file) => inJpeg(file, limits))
    : Effect.succeed({ marks: {} });

export const readMarks = (
  source: ImageSource,
  limits?: NotesLimits,
): Effect.Effect<Marks, MarksFailure> =>
  Effect.map(readNoted(source, limits), ({ marks }) => marks);

const notedInPacket = (packet: Uint8Array) =>
  Result.gen(function* () {
    const xml = yield* decodeXmp(packet);
    const marks = yield* marksOfXmp(xml);
    const { takenAt } = detailsInXmp((yield* parseXmp(xml)).written);
    const time = takenAt ? { takenAt: new Date(takenAt).getTime() } : {};
    return { marks, ...time } satisfies Noted;
  });

/** What is noted in the TIFF beside a photo. */
export const readSidecarNoted = (
  file: Blob,
): Effect.Effect<Noted, MarksFailure> =>
  Effect.flatMap(xmpOfTiff(file), (packet) =>
    packet
      ? Effect.fromResult(notedInPacket(packet))
      : Effect.succeed({ marks: {} }),
  );
