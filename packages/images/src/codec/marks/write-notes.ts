import type { XmpDamaged } from "../../errors";
import type { JpegNotes, Note } from "./jpeg-notes";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";
import { ExifHeader, LongestSegment, segmentOf, XmpHeader } from "./jpeg-notes";
import { readTiff } from "./write-exif";
import { encodeXmp, fitXmp } from "./write-xmp";

/**
 * Puts other notes in a JPEG, as the smallest change of its bytes. The picture
 * is never part of that.
 */

/** Bytes of a file to take out, and what to put in their place. */
export interface Change {
  readonly offset: number;
  readonly length: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

/** Why notes can't be written. */
export type WriteMarksFailure = NotesDamaged | XmpDamaged;
export type Outcome<A> = Result.Result<A, WriteMarksFailure>;

export const damaged = (reason: string) =>
  Result.fail(new NotesDamaged({ reason }));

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

const App1 = 0xe1;
/** Of the picture, behind the notes: its marker and its length. */
export const SegmentStart = 4;
/** For what other apps may want to add, without writing the photo anew. */
const Room = 2048;
export const LongestXmp = LongestSegment - XmpHeader.length;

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

/** Notes to write. Without one, what is there stays as it is. */
interface Notes {
  readonly exif: Uint8Array | null;
  readonly xmp: string | null;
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
export const putNotes = (
  head: Uint8Array,
  now: JpegNotes,
  { exif, xmp }: Notes,
): Outcome<Uint8Array> =>
  Result.gen(function* () {
    const pieces: Piece[] = [];
    if (xmp !== null) {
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
    }
    if (exif) {
      // Last of those at one place, so that it comes before them in the file.
      const { start, end } = now.exif ?? { start: now.start, end: now.start };
      const bytes = yield* segmentOf(App1, ExifHeader, exif);
      pieces.push({ start, end, bytes });
    }
    const pictures = yield* movedPictures(now.pictures, pieces);
    return withPieces(head, [...pieces, ...pictures]);
  });

/** The packet with room behind it, as far as a note can be so long. */
export const withXmpRoom = (xmp: string): Outcome<string> => {
  const least = encodeXmp(xmp).length;
  const length = Math.max(least, Math.min(least + Room, LongestXmp));
  return Result.map(fitXmp(xmp, length), (roomy) => roomy ?? xmp);
};
