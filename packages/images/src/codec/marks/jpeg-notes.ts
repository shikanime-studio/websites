import type { Held } from "../containers/container";
import type { Span } from "./xmp";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";

/**
 * Finds the notes of a JPEG: everything before the picture itself. Those that
 * don't fit together are refused, so that nobody writes among them.
 */

const StartOfImage = 0xffd8;
const [StartOfScan, App1, App2, Filler] = [0xda, 0xe1, 0xe2, 0xff] as const;
const App0 = 0xe0;
/** From here on, markers have a length and data. */
const [FirstWithData, LastWithData] = [0xc0, 0xfe] as const;
/** Those that have none: restarts, and the start and end of a picture. */
const hasNoData = (marker: number): boolean => marker >= 0xd0 && marker <= 0xd9;

export const XmpHeader = "http://ns.adobe.com/xap/1.0/\0";
export const ExifHeader = "Exif\0\0";
/** Where the other pictures are that some cameras put behind the first. */
export const PicturesHeader = "MPF\0";

/** What a segment can hold, but for its length. */
export const LongestSegment = 0xffff - 2;

const startsWith = (bytes: Uint8Array, header: string): boolean =>
  bytes.length >= header.length &&
  Array.from(header).every((char, i) => bytes[i] === char.charCodeAt(0));

const damaged = (reason: string) => Result.fail(new NotesDamaged({ reason }));

/** One note: its whole segment, and what comes after its header. */
export interface Note extends Span {
  readonly body: Uint8Array;
}

export interface JpegNotes {
  readonly xmp: Note | null;
  readonly exif: Note | null;
  readonly pictures: Note | null;
  /** Where another note can go: behind what has to be first. */
  readonly start: number;
  /** Where the picture starts. */
  readonly end: number;
}

/** Only what they say. */
export const heldIn = ({
  exif,
  xmp,
}: Pick<JpegNotes, "exif" | "xmp">): Held => ({
  exif: exif?.body ?? null,
  xmp: xmp?.body ?? null,
});

/**
 * The notes of a JPEG, of which these are the first bytes. Nothing when the
 * bytes end before the notes do.
 */
export function notesOfJpeg(
  bytes: Uint8Array,
): Result.Result<JpegNotes | null, NotesDamaged> {
  let xmp: Note | null = null;
  let exif: Note | null = null;
  let pictures: Note | null = null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 2 || view.getUint16(0) !== StartOfImage) {
    return damaged("It does not start like a JPEG");
  }
  let at = 2;
  let start = at;
  while (at + 4 <= bytes.length) {
    const marker = view.getUint8(at + 1);
    if (view.getUint8(at) !== Filler) return damaged("A note is missing");
    // Any number of these may stand before a marker.
    if (marker === Filler) {
      at++;
      continue;
    }
    if (marker === StartOfScan) {
      return Result.succeed({ xmp, exif, pictures, start, end: at });
    }
    const isNote =
      marker >= FirstWithData && marker <= LastWithData && !hasNoData(marker);
    const length = view.getUint16(at + 2);
    if (!isNote || length < 2) return damaged("A note is not one");
    const next = at + 2 + length;
    if (next > bytes.length) return Result.succeed(null);
    const body = bytes.subarray(at + 4, next);
    const noteAfter = (header: string): Note => ({
      ...{ start: at, end: next, body: body.subarray(header.length) },
    });
    if (marker === App0 && start === at) start = next;
    if (marker === App1 && startsWith(body, XmpHeader)) {
      // Two apps would each go by another one.
      if (xmp) return damaged("It has XMP twice");
      xmp = noteAfter(XmpHeader);
    } else if (marker === App1 && startsWith(body, ExifHeader)) {
      if (exif) return damaged("It has EXIF twice");
      exif = noteAfter(ExifHeader);
    } else if (marker === App2 && startsWith(body, PicturesHeader)) {
      if (pictures) return damaged("It lists its pictures twice");
      pictures = noteAfter(PicturesHeader);
    }
    at = next;
  }
  return Result.succeed(null);
}

/** A segment with this note, as it is in the file. */
export function segmentOf(
  marker: number,
  header: string,
  body: Uint8Array,
): Result.Result<Uint8Array<ArrayBuffer>, NotesDamaged> {
  const length = header.length + body.length;
  if (length > LongestSegment) return damaged("There is no room for more");
  const segment = new Uint8Array(4 + length);
  new DataView(segment.buffer).setUint16(2, 2 + length);
  segment.set([Filler, marker]);
  segment.set(
    Array.from(header, (char) => char.charCodeAt(0)),
    4,
  );
  segment.set(body, 4 + header.length);
  return Result.succeed(segment);
}
