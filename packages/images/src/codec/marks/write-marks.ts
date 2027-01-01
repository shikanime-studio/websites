import type { JpegNotes } from "./jpeg-notes";
import type { Marks } from "./marks";
import type { Change, Outcome } from "./write-notes";
import { Result } from "effect";
import { ExifHeader, LongestSegment, notesOfJpeg } from "./jpeg-notes";
import { marksOfXmp, valuesOfMarks } from "./marks";
import { marksOfJpeg } from "./read-marks";
import { starsInExif } from "./write-exif";
import {
  changeBetween,
  damaged,
  putNotes,
  SegmentStart,
  withXmpRoom,
} from "./write-notes";
import { emptyXmp, encodeXmp, fitXmp, setXmp } from "./write-xmp";
import { decodeXmp, readXmp } from "./xmp";

/**
 * Writes marks into a photo or the notes of a file beside it, as the smallest change of
 * its bytes. The picture is never part of that, and what does not check out is
 * left alone.
 */

/** Whether a file that has these marks says all of the others. */
const says = (marks: Marks, { stars, flag }: Marks): boolean =>
  (stars === undefined || stars === marks.stars) &&
  (flag === undefined || flag === (marks.flag ?? "unmarked"));

const rateXmp = (xml: string, change: Marks): Outcome<string> =>
  Result.flatMap(readXmp(xml), (values) =>
    setXmp(xml, valuesOfMarks(values, change)),
  );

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
    const roomy = yield* withXmpRoom(xmp);
    const exif =
      added && added.length <= LongestSegment - ExifHeader.length
        ? added
        : yield* exifWith(false);
    return yield* putNotes(head, now, { exif, xmp: roomy });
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
