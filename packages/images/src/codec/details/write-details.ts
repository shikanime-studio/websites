import type { JpegNotes } from "../marks/jpeg-notes";
import type { Change, Outcome } from "../marks/write-notes";
import type { SaidDetails } from "./details";
import { Result } from "effect";
import { editExif, emptyExif, isLittleExif } from "../exif/exif-edit";
import { ExifHeader, LongestSegment, notesOfJpeg } from "../marks/jpeg-notes";
import {
  changeBetween,
  damaged,
  putNotes,
  SegmentStart,
  withXmpRoom,
} from "../marks/write-notes";
import { emptyXmp, encodeXmp, fitXmp, setXmp } from "../marks/write-xmp";
import { decodeXmp, parseXmp } from "../marks/xmp";
import {
  NoDetails,
  saysDetails,
  tidyDetails,
  valuesOfDetails,
} from "./details";
import { exifOfDetails } from "./exif-details";
import { detailsOfNotes, detailsOfPacket } from "./read-details";

/**
 * Writes details into a photo or the notes of a file beside it, as the smallest
 * change of its bytes. The picture is never part of that, and what does not
 * check out is left alone.
 */

const LongestExif = LongestSegment - ExifHeader.length;

/** None of what EXIF has a tag for. */
const notInExif = (said: SaidDetails): SaidDetails => ({
  ...said,
  ...(said.description !== undefined && { description: "" }),
  ...(said.author !== undefined && { author: "" }),
  ...(said.copyright !== undefined && { copyright: "" }),
  ...(said.takenAt !== undefined && { takenAt: "" }),
  ...(said.place !== undefined && { place: null }),
});

const isInExif = ({ main, subs }: ReturnType<typeof exifOfDetails>): boolean =>
  [...main.values()].some(Boolean) || subs.some(({ tags }) => tags !== null);

interface Written {
  /** Nothing where it stays as it is. */
  readonly exif: Uint8Array | null;
  /** Whether EXIF says all that it has a tag for. */
  readonly isWhole: boolean;
}

/** EXIF has little room. What does not fit there is only in XMP. */
const writeExif = (
  { exif }: JpegNotes,
  said: SaidDetails,
): Outcome<Written> => {
  const before = exif?.body ?? emptyExif;
  const isLittle = isLittleExif(before);
  const changes = exifOfDetails(said, isLittle);
  if (changes.main.size + changes.subs.length === 0) {
    return Result.succeed({ exif: null, isWhole: true });
  }
  if (!exif && !isInExif(changes)) {
    return Result.succeed({ exif: null, isWhole: true });
  }
  return Result.flatMap(
    editExif(before, changes),
    (after): Outcome<Written> => {
      if (after.length <= LongestExif) {
        return Result.succeed({ exif: after, isWhole: true });
      }
      // Nothing old may stay there, and next to it something else in XMP.
      return Result.map(
        editExif(before, exifOfDetails(notInExif(said), isLittle)),
        (least) => ({ exif: exif && least, isWhole: false }),
      );
    },
  );
};

/** The packet, or nothing where there is none and it has nothing to say. */
const writeXmp = (
  { xmp }: JpegNotes,
  said: SaidDetails,
  isWhole: boolean,
): Outcome<string | null> =>
  Result.gen(function* () {
    const xml = xmp ? yield* decodeXmp(xmp.body) : emptyXmp;
    const { written } = yield* parseXmp(xml);
    const how = { none: "gone", isInExif: isWhole } as const;
    const after = yield* setXmp(xml, valuesOfDetails(written, said, how));
    return after === xml ? null : after;
  });

/** In as many bytes as before where that is possible, so that nothing moves. */
const writeNotes = (
  head: Uint8Array,
  now: JpegNotes,
  said: SaidDetails,
): Outcome<Uint8Array> =>
  Result.gen(function* () {
    const { exif, isWhole } = yield* writeExif(now, said);
    const xmp = yield* writeXmp(now, said, isWhole);
    const more = exif ? exif.length - (now.exif?.body.length ?? 0) : 0;
    if (now.xmp) {
      const packet = xmp ?? (yield* decodeXmp(now.xmp.body));
      const room = now.xmp.body.length;
      // A note that is new also has a header.
      for (const length of now.exif ? [room - more, room] : [room]) {
        const fitting = length > 0 ? yield* fitXmp(packet, length) : null;
        if (fitting === null) continue;
        const after = putNotes(head, now, { exif, xmp: fitting });
        if (Result.isSuccess(after)) return after.success;
      }
    }
    const roomy = xmp === null ? null : yield* withXmpRoom(xmp);
    return yield* putNotes(head, now, { exif, xmp: roomy });
  });

/** What to change in a JPEG so that it says this. Nothing when it does. */
export const putDetailsInJpeg = (
  jpeg: Uint8Array,
  change: SaidDetails,
): Outcome<Change | null> =>
  Result.gen(function* () {
    const now = yield* notesOfJpeg(jpeg);
    if (!now) return yield* damaged("Its notes don't end");
    // With the start of the picture, where the notes are known to end.
    const head = jpeg.subarray(0, now.end + SegmentStart);
    const before = { ...NoDetails, ...(yield* detailsOfNotes(now)) };
    const said = tidyDetails(change);
    if (saysDetails(before, said)) return null;
    const after = yield* writeNotes(head, now, said);
    // Nothing is written that could not be read again.
    const then = yield* notesOfJpeg(after);
    const read = then && (yield* detailsOfNotes(then));
    if (
      !read ||
      !saysDetails({ ...NoDetails, ...read }, { ...before, ...said })
    ) {
      return yield* damaged("The details could not be read again");
    }
    return changeBetween(head, after);
  });

const writePacket = (
  bytes: Uint8Array,
  said: SaidDetails,
): Outcome<Uint8Array<ArrayBuffer>> =>
  Result.gen(function* () {
    const xml = yield* decodeXmp(bytes);
    const { written } = yield* parseXmp(xml);
    const how = { none: "empty", isInExif: false } as const;
    return encodeXmp(yield* setXmp(xml, valuesOfDetails(written, said, how)));
  });

/**
 * What to change in the packet of a file beside a photo, so that it says this.
 * It also says what there is none of, as the photo itself may have it.
 */
export const putDetailsInPacket = (
  bytes: Uint8Array,
  change: SaidDetails,
): Outcome<Change | null> =>
  Result.gen(function* () {
    const said = tidyDetails(change);
    const before = yield* detailsOfPacket(bytes);
    const isSaid = (now: SaidDetails) =>
      Object.keys(said).every((key) => key in now) &&
      saysDetails({ ...NoDetails, ...now }, said);
    if (isSaid(before)) return null;
    const after = yield* writePacket(bytes, said);
    if (!isSaid({ ...(yield* detailsOfPacket(after)) })) {
      return yield* damaged("The details could not be read again");
    }
    return changeBetween(bytes, after);
  });
