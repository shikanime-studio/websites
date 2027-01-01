import type { SaidDetails } from "../codec/details/details";
import type { ExifTagEntry } from "../codec/exif/exif";
import type { Bytes } from "./bytes";
import type { Notes } from "./formats";
import { Result } from "effect";
import { exifOfDetails } from "../codec/details/exif-details";
import { putDetailsInPacket } from "../codec/details/write-details";
import { DateTimeOriginalTagId } from "../codec/exif/exif";
import { editExif, emptyExif, isLittleExif } from "../codec/exif/exif-edit";
import {
  ArtistTagId,
  CopyrightTagId,
  DescriptionTagId,
  writeExif,
} from "../codec/exif/exif-write";
import { emptyPacket } from "../codec/marks/write-marks";
import { changed } from "../codec/marks/write-notes";

/**
 * What someone says of a photo, in a file that is made of it. It goes before
 * what the photo had in it, which may be older, or taken out since.
 */

const isSaid = (value: unknown): boolean =>
  value !== null && value !== "" && !(Array.isArray(value) && !value.length);

const only = (
  details: SaidDetails,
  isKept: (key: string) => boolean,
): SaidDetails =>
  Object.fromEntries(
    Object.entries(details).filter(
      ([key, value]) => isKept(key) && isSaid(value),
    ),
  );

const Rights = new Set(["author", "copyright"]);

const keeps: Readonly<Record<Notes, (key: string) => boolean>> = {
  place: () => true,
  all: (key) => key !== "place",
  rights: (key) => Rights.has(key),
  none: () => false,
};

/** What of it a file may say. What is said to be none is left out. */
export const detailsFor = (details: SaidDetails, notes: Notes): SaidDetails =>
  only(details, keeps[notes]);

/** A tag has bytes, which readers take for UTF-8. */
const inUtf8 = (text: string): string =>
  Array.from(new TextEncoder().encode(text), (byte) =>
    String.fromCharCode(byte),
  ).join("");

const replaced: ReadonlySet<number> = new Set([
  ...[DescriptionTagId, ArtistTagId, CopyrightTagId, DateTimeOriginalTagId],
]);

/** The tags of a photo, with these in the place of its own. */
export const tagsWith = (
  tags: readonly ExifTagEntry[],
  { description = "", author = "", copyright = "", takenAt = "" }: SaidDetails,
): ExifTagEntry[] => {
  const said: ExifTagEntry[] = [
    { tagId: DescriptionTagId, value: inUtf8(description) },
    { tagId: ArtistTagId, value: inUtf8(author) },
    { tagId: CopyrightTagId, value: inUtf8(copyright) },
    {
      tagId: DateTimeOriginalTagId,
      value: takenAt.replaceAll("-", ":").replace("T", " "),
    },
  ];
  return [
    ...tags.filter(({ tagId }) => !replaced.has(tagId)),
    ...said.filter(({ value }) => value !== ""),
  ];
};

/** All of it as EXIF, with the place, which has a directory of its own. */
export function exifWith(
  tags: readonly ExifTagEntry[],
  { place }: SaidDetails,
): Uint8Array<ArrayBuffer> | null {
  const exif = writeExif(tags);
  if (!place) return exif;
  const before = exif ?? emptyExif;
  const changes = exifOfDetails({ place }, isLittleExif(before));
  return new Uint8Array(Result.getOrThrow(editExif(before, changes)));
}

/** A packet of XMP that says it too, or nothing when there is nothing to say. */
export function packetWith(
  details: SaidDetails,
  before?: Bytes,
): Bytes | undefined {
  if (Object.keys(details).length === 0) return before;
  const packet = before ?? emptyPacket;
  const change = Result.getOrThrow(putDetailsInPacket(packet, details));
  return change ? new Uint8Array(changed(packet, change)) : packet;
}
