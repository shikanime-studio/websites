import type { XmpDamaged } from "../../errors";
import type { JpegNotes, Note } from "./jpeg-notes";
import type { Marks } from "./marks";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";
import {
  ExifHeader,
  LongestSegment,
  notesOfJpeg,
  segmentOf,
  XmpHeader,
} from "./jpeg-notes";
import { marksOfXmp, valuesOfMarks } from "./marks";
import { marksOfJpeg } from "./read-marks";
import { readTiff, starsInExif } from "./write-exif";
import { emptyXmp, encodeXmp, fitXmp, setXmp } from "./write-xmp";
import { decodeXmp, readXmp } from "./xmp";

/**
 * Writes marks into a photo or the notes of a file beside it, as the smallest change of
 * its bytes. The picture is never part of that, and what does not check out is
 * left alone.
 */

/** Bytes of a file to take out, and what to put in their place. */
export interface Change {
  readonly offset: number;
  readonly length: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

export type WriteMarksFailure = NotesDamaged | XmpDamaged;
type Outcome<A> = Result.Result<A, WriteMarksFailure>;

const damaged = (reason: string) => Result.fail(new NotesDamaged({ reason }));

/** From the first byte that differs to the last. Nothing when none does. */
export function changeBetween(
  before: Uint8Array,
  after: Uint8Array,
): Change | null {
  const shorter = Math.min(before.length, after.length);
  let offset = 0;
  while (offset < shorter && before[offset] === after[offset]) offset++;
  if (offset === before.length && offset === after.length) return null;
  let same = 0;
  while (
    same < shorter - offset &&
    before[before.length - 1 - same] === after[after.length - 1 - same]
  ) {
    same++;
  }
  return {
    ...{ offset, length: before.length - offset - same },
    bytes: new Uint8Array(after.subarray(offset, after.length - same)),
  };
}

/** What a file is after a change. */
export function changed(
  before: Uint8Array,
  { offset, length, bytes }: Change,
): Uint8Array<ArrayBuffer> {
  const after = new Uint8Array(before.length - length + bytes.length);
  after.set(before.subarray(0, offset));
  after.set(bytes, offset);
  after.set(before.subarray(offset + length), offset + bytes.length);
  return after;
}

/** Whether a file that has these marks says all of the others. */
const says = (marks: Marks, { stars, flag }: Marks): boolean =>
  (stars === undefined || stars === marks.stars) &&
  (flag === undefined || flag === (marks.flag ?? "unmarked"));

const rateXmp = (xml: string, change: Marks): Outcome<string> =>
  Result.flatMap(readXmp(xml), (values) =>
    setXmp(xml, valuesOfMarks(values, change)),
  );

const [App1, SegmentStart] = [0xe1, 4] as const;
/** For what other apps may want to add, without writing the photo anew. */
const Room = 2048;
const LongestXmp = LongestSegment - XmpHeader.length;

const PicturesTagId = 0xb002;
/** Of each picture: 4 bytes on what it is, its size, where it is, and more. */
const PictureLength = 16;

/** The list of pictures, where the first is this much larger. */
function growFirst(pictures: Note, growth: number): Outcome<Uint8Array> {
  const tiff = new Uint8Array(pictures.body);
  return Result.flatMap(readTiff(tiff), ({ view, isLittle, directory }) => {
    const entry = directory.entries.get(PicturesTagId);
    if (!entry || entry.count < PictureLength) {
      return damaged("Its list of pictures can't be read");
    }
    const sizeAt = entry.valueAt + 4;
    view.setUint32(sizeAt, view.getUint32(sizeAt, isLittle) + growth, isLittle);
    return Result.succeed(tiff);
  });
}

interface Notes {
  readonly exif: Uint8Array | null;
  readonly xmp: string;
}

interface Piece {
  readonly start: number;
  readonly end: number;
  readonly bytes: Uint8Array;
}

const growthOf = (pieces: readonly Piece[]): number =>
  pieces.reduce(
    (sum, { start, end, bytes }) => sum + bytes.length - (end - start),
    0,
  );

/** The list of pictures, when notes before the others grow or shrink. */
const movedPictures = (
  pictures: Note | null | undefined,
  pieces: readonly Piece[],
): Outcome<readonly Piece[]> => {
  if (!pictures) return Result.succeed([]);
  const behind = pieces.filter(({ start }) => start >= pictures.end);
  if (growthOf(behind) !== 0) {
    return damaged("There is no room before its other pictures");
  }
  const growth = growthOf(pieces);
  if (growth === 0) return Result.succeed([]);
  const { end, body } = pictures;
  return Result.map(growFirst(pictures, growth), (bytes) => [
    { start: end - body.length, end, bytes },
  ]);
};

/** Puts each piece in its place. */
const withPieces = (
  head: Uint8Array,
  pieces: readonly Piece[],
): Uint8Array<ArrayBuffer> =>
  // From the end, so that those before stay where they are.
  [...pieces]
    .sort((a, b) => b.start - a.start || b.end - a.end)
    .reduce(
      (after, { start, end, bytes }) =>
        changed(after, {
          ...{ offset: start, length: end - start },
          bytes: new Uint8Array(bytes),
        }),
      new Uint8Array(head),
    );

/** All before the picture, with other notes. */
const putNotes = (
  head: Uint8Array,
  now: JpegNotes,
  { exif, xmp }: Notes,
): Outcome<Uint8Array> =>
  Result.gen(function* () {
    const pieces: Piece[] = [];
    if (now.exif && exif) {
      const bytes = yield* segmentOf(App1, ExifHeader, exif);
      pieces.push({ start: now.exif.start, end: now.exif.end, bytes });
    }
    // Where there is none yet, behind EXIF. Offsets of other pictures count
    // from their list, so nothing new may come between that and them.
    const at = Math.min(
      now.exif?.end ?? now.start,
      now.pictures?.start ?? now.end,
    );
    pieces.push({
      ...{ start: now.xmp?.start ?? at, end: now.xmp?.end ?? at },
      bytes: yield* segmentOf(App1, XmpHeader, encodeXmp(xmp)),
    });
    const pictures = yield* movedPictures(now.pictures, pieces);
    return withPieces(head, [...pieces, ...pictures]);
  });

/**
 * The notes with these marks, in as many bytes as before where that is
 * possible: then no other byte of the photo has to move.
 */
const rateNotes = (
  head: Uint8Array,
  now: JpegNotes,
  change: Marks,
): Outcome<Uint8Array> =>
  Result.gen(function* () {
    const packet = now.xmp ? yield* decodeXmp(now.xmp.body) : emptyXmp;
    const xmp = yield* rateXmp(packet, change);
    const exifWith = (isAdding: boolean) =>
      now.exif && change.stars !== undefined
        ? starsInExif(now.exif.body, change.stars, { isAdding })
        : Result.succeed(null);
    const added = yield* exifWith(true);
    if (now.xmp) {
      const room = now.xmp.body.length;
      const more = added && now.exif ? added.length - now.exif.body.length : 0;
      for (const [exif, length] of [
        [added, room - more],
        [yield* exifWith(false), room],
      ] as const) {
        const fitting = yield* fitXmp(xmp, length);
        if (fitting === null) continue;
        const after = putNotes(head, now, { exif, xmp: fitting });
        if (Result.isSuccess(after)) return after.success;
      }
    }
    const least = encodeXmp(xmp).length;
    const roomy = yield* fitXmp(
      xmp,
      Math.max(least, Math.min(least + Room, LongestXmp)),
    );
    const exif =
      added && added.length <= LongestSegment - ExifHeader.length
        ? added
        : yield* exifWith(false);
    return yield* putNotes(head, now, { exif, xmp: roomy ?? xmp });
  });

/** What to change in a JPEG so that it has these marks. */
export const rateJpeg = (
  jpeg: Uint8Array,
  change: Marks,
): Outcome<Change | null> =>
  Result.gen(function* () {
    const now = yield* notesOfJpeg(jpeg);
    if (!now) return yield* damaged("Its notes don't end");
    // With the start of the picture, where the notes are known to end.
    const head = jpeg.subarray(0, now.end + SegmentStart);
    const before = yield* marksOfJpeg(now);
    if (says(before, change)) return null;
    const after = yield* rateNotes(head, now, change);
    // Nothing is written that could not be read again.
    const then = yield* notesOfJpeg(after);
    if (!then || !says(yield* marksOfJpeg(then), { ...before, ...change })) {
      return yield* damaged("The marks could not be read again");
    }
    return changeBetween(head, after);
  });

/** What to change in a packet, such as that of the TIFF beside a photo. */
export const ratePacket = (
  bytes: Uint8Array,
  change: Marks,
): Outcome<Change | null> =>
  Result.gen(function* () {
    const xml = yield* decodeXmp(bytes);
    const before = yield* marksOfXmp(xml);
    if (says(before, change)) return null;
    const after = yield* rateXmp(xml, change);
    if (!says(yield* marksOfXmp(after), { ...before, ...change })) {
      return yield* damaged("The marks could not be read again");
    }
    return changeBetween(bytes, encodeXmp(after));
  });

/** A packet that says nothing yet. */
export const emptyPacket = encodeXmp(emptyXmp);

/** The marks in a packet. */
export const marksOfPacket = (packet: Uint8Array): Outcome<Marks> =>
  Result.flatMap(decodeXmp(packet), marksOfXmp);

/** A packet that says nothing but these marks. */
export const packetOfMarks = (marks: Marks): Outcome<Uint8Array<ArrayBuffer>> =>
  Result.map(rateXmp(emptyXmp, marks), encodeXmp);
