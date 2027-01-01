import type { Container, Held } from "../containers/container";
import type { JpegNotes } from "../marks/jpeg-notes";
import type { Change, Outcome } from "../marks/write-notes";
import type { SaidDetails } from "./details";
import { Result } from "effect";
import { containerOf, putHeld, readHeld } from "../containers/containers";
import { editExif, emptyExif, isLittleExif } from "../exif/exif-edit";
import {
  ExifHeader,
  heldIn,
  LongestSegment,
  notesOfJpeg,
} from "../marks/jpeg-notes";
import { withRoom } from "../marks/tiff-notes";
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

const Jpeg = "image/jpeg";
const LongestExif = LongestSegment - ExifHeader.length;

/** A file, and what it is. */
export interface PhotoBytes {
  readonly bytes: Uint8Array;
  readonly mimeType: string | undefined;
}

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

/** In a JPEG it has little room. What does not fit there is only in XMP. */
const writeExif = (
  { exif }: Held,
  said: SaidDetails,
  longest = Number.POSITIVE_INFINITY,
): Outcome<Written> => {
  const before = exif ?? emptyExif;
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
      if (after.length <= longest) {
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
  { xmp }: Held,
  said: SaidDetails,
  isWhole: boolean,
): Outcome<string | null> =>
  Result.gen(function* () {
    const xml = xmp ? yield* decodeXmp(xmp) : emptyXmp;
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
    const held = heldIn(now);
    const { exif, isWhole } = yield* writeExif(held, said, LongestExif);
    const xmp = yield* writeXmp(held, said, isWhole);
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
    const before = { ...NoDetails, ...(yield* detailsOfNotes(heldIn(now))) };
    const said = tidyDetails(change);
    if (saysDetails(before, said)) return null;
    const after = yield* writeNotes(head, now, said);
    // Nothing is written that could not be read again.
    const then = yield* notesOfJpeg(after);
    const read = then && (yield* detailsOfNotes(heldIn(then)));
    if (
      !read ||
      !saysDetails({ ...NoDetails, ...read }, { ...before, ...said })
    ) {
      return yield* damaged("The details could not be read again");
    }
    return changeBetween(head, after);
  });

/** In as many bytes as before, where it fits. Else with room for more. */
const packetOf = (xml: string, before: Uint8Array | null) =>
  Result.gen(function* () {
    const fitting = before ? yield* fitXmp(xml, before.length) : null;
    return fitting === null
      ? yield* withRoom(encodeXmp(xml))
      : encodeXmp(fitting);
  });

/** The same for the formats that keep their notes in another way. */
const putInContainer = (
  container: Container,
  file: Uint8Array,
  change: SaidDetails,
): Outcome<Change | null> =>
  Result.gen(function* () {
    const held = yield* readHeld(container, file);
    const before = { ...NoDetails, ...(yield* detailsOfNotes(held)) };
    const said = tidyDetails(change);
    if (saysDetails(before, said)) return null;
    const { exif, isWhole } = yield* writeExif(held, said);
    const xml = yield* writeXmp(held, said, isWhole);
    const after = yield* putHeld(container, file, {
      exif: exif ?? undefined,
      xmp: xml === null ? undefined : yield* packetOf(xml, held.xmp),
    });
    // Nothing is written that could not be read again.
    const read = yield* detailsOfNotes(yield* readHeld(container, after));
    if (!saysDetails({ ...NoDetails, ...read }, { ...before, ...said })) {
      return yield* damaged("The details could not be read again");
    }
    return changeBetween(file, after);
  });

/** Whether photos of this kind have room for details, which is no RAW. */
export const canHoldDetails = (mimeType: string | undefined): boolean =>
  mimeType === Jpeg || containerOf(mimeType) !== undefined;

/**
 * What to change in a photo so that it says this. Nothing when it does. It fails
 * for a format that no one here writes into, such as those of cameras.
 */
export const putDetailsInPhoto = (
  { bytes, mimeType }: PhotoBytes,
  change: SaidDetails,
): Outcome<Change | null> => {
  if (mimeType === Jpeg) return putDetailsInJpeg(bytes, change);
  const container = containerOf(mimeType);
  return container
    ? putInContainer(container, bytes, change)
    : damaged("Nothing is written into this format");
};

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
