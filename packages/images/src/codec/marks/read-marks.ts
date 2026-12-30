import type { UnreadablePhoto, XmpDamaged } from "../../errors";
import type { ImageSource } from "../source";
import type { Marks } from "./marks";
import { Effect, Result } from "effect";
import { NotesDamaged } from "../../errors";
import { ExifDataView } from "../exif/exif";
import { readPreview } from "../preview";
import { readBytes } from "../source";
import { eitherMarks, marksOfExif, marksOfXmp } from "./marks";
import { decodeXmp } from "./xmp";

/**
 * Finds the marks in a photo and beside it, and reads no more than it needs. A
 * photo whose notes don't fit together says nothing.
 */

const StartOfImage = 0xffd8;
const [StartOfScan, App1, Filler] = [0xda, 0xe1, 0xff] as const;
/** From here on, markers have a length and data. */
const [FirstWithData, LastWithData] = [0xc0, 0xfe] as const;
/** Those that have none: restarts, and the start and end of a picture. */
const hasNoData = (marker: number): boolean => marker >= 0xd0 && marker <= 0xd9;

const XmpHeader = "http://ns.adobe.com/xap/1.0/\0";
const ExifHeader = "Exif\0\0";

/** Notes come before the picture, most often within this many bytes. */
const FirstRead = 128 * 1024;
/** Some cameras put a second small picture among the notes. */
const MostRead = 32 * 1024 * 1024;

const startsWith = (bytes: Uint8Array, header: string): boolean =>
  bytes.length >= header.length &&
  Array.from(header).every((char, i) => bytes[i] === char.charCodeAt(0));

const damaged = (reason: string) => Result.fail(new NotesDamaged({ reason }));

export interface JpegNotes {
  readonly xmp: Uint8Array | null;
  readonly exif: Uint8Array | null;
}

/**
 * The XMP and EXIF of a JPEG, of which these are the first bytes. Nothing when
 * the bytes end before the notes do.
 */
export function notesOfJpeg(
  bytes: Uint8Array,
): Result.Result<JpegNotes | null, NotesDamaged> {
  let xmp: Uint8Array | null = null;
  let exif: Uint8Array | null = null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 2 || view.getUint16(0) !== StartOfImage) {
    return damaged("It does not start like a JPEG");
  }
  let at = 2;
  while (at + 4 <= bytes.length) {
    const marker = view.getUint8(at + 1);
    if (view.getUint8(at) !== Filler) return damaged("A note is missing");
    // Any number of these may stand before a marker.
    if (marker === Filler) {
      at++;
      continue;
    }
    if (marker === StartOfScan) return Result.succeed({ xmp, exif });
    const isNote =
      marker >= FirstWithData && marker <= LastWithData && !hasNoData(marker);
    const length = view.getUint16(at + 2);
    if (!isNote || length < 2) return damaged("A note is not one");
    const next = at + 2 + length;
    if (next > bytes.length) return Result.succeed(null);
    const body = bytes.subarray(at + 4, next);
    if (marker === App1 && startsWith(body, XmpHeader)) {
      // Two apps would each go by another one.
      if (xmp) return damaged("It has XMP twice");
      xmp = body.subarray(XmpHeader.length);
    } else if (marker === App1 && startsWith(body, ExifHeader)) {
      if (exif) return damaged("It has EXIF twice");
      exif = body.subarray(ExifHeader.length);
    }
    at = next;
  }
  return Result.succeed(null);
}

/**
 * XMP goes before EXIF: an app that only knows XMP, such as Lightroom, leaves
 * the stars that were in EXIF as they are.
 */
export function marksOfJpeg({
  xmp,
  exif,
}: JpegNotes): Result.Result<Marks, XmpDamaged> {
  // A copy, as an EXIF of its own starts at zero.
  const tags = exif
    ? new ExifDataView(exif.slice().buffer).getTagEntries()
    : [];
  const inExif = marksOfExif(
    new Map(tags.map(({ tagId, value }) => [tagId, value])),
  );
  if (!xmp) return Result.succeed(inExif);
  return Result.map(Result.flatMap(decodeXmp(xmp), marksOfXmp), (inXmp) =>
    eitherMarks(inXmp, inExif),
  );
}

const inJpeg = Effect.fnUntraced(function* (file: Blob) {
  for (let size = FirstRead; ; size *= 4) {
    const bytes = yield* readBytes(file.slice(0, size));
    const notes = yield* Effect.fromResult(notesOfJpeg(new Uint8Array(bytes)));
    if (notes) return yield* Effect.fromResult(marksOfJpeg(notes));
    if (size >= file.size || size >= MostRead) {
      return yield* new NotesDamaged({ reason: "Its notes don't end" });
    }
  }
});

const Fuji = "image/x-fujifilm-raf";

export type MarksFailure = UnreadablePhoto | NotesDamaged | XmpDamaged;

/** The marks inside of a photo. None for a format that Fade can't look into. */
export const readMarks = (
  source: ImageSource,
): Effect.Effect<Marks, MarksFailure> =>
  source.mimeType === "image/jpeg" || source.mimeType === Fuji
    ? // A camera writes the stars it was given into the JPEG of its RAW.
      Effect.flatMap(readPreview(source), inJpeg)
    : Effect.succeed({});

/** The marks in an `.xmp` file. */
export const readSidecarMarks = (
  file: Blob,
): Effect.Effect<Marks, UnreadablePhoto | XmpDamaged> =>
  Effect.flatMap(readBytes(file), (bytes) =>
    Effect.fromResult(
      Result.flatMap(decodeXmp(new Uint8Array(bytes)), marksOfXmp),
    ),
  );
