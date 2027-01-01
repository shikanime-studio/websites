import type { Bytes } from "../../output/bytes";
import type { TagChanges } from "../exif/exif-edit";
import type { TiffDirectory } from "../tiff-directory";
import type { Container } from "./container";
import { Bytes as Some } from "@shikanime-studio/std";
import { Result } from "effect";
import { LittleEndianness } from "../exif/exif";
import { editExif } from "../exif/exif-edit";
import { readDirectory } from "../tiff-directory";
import { damaged, viewOf } from "./container";

/**
 * A TIFF is made of the same directories as EXIF, so its tags are those of the
 * photo. Parts that change move to the end, and the picture stays where it is.
 */

const XmpTag = 700;
const ByteType = 1;
/** Where the parts of a picture are, and how long each is. */
const Parts = [
  [273, 279],
  [324, 325],
] as const;
/** What photos from a sensor have, which are TIFFs too: nobody writes those. */
const SensorTags = [330, 50706] as const;
/** A TIFF may have several pictures. This many are more than any app writes. */
const MostPictures = 256;
const MostParts = 2 ** 20;

/** Every directory with a picture, and the tags of it that tell where. */
function directoriesOf(file: Uint8Array): readonly TiffDirectory[] {
  const view = viewOf(file);
  const isLittle = view.getUint16(0) === LittleEndianness;
  const all: TiffDirectory[] = [];
  let at = view.getUint32(4, isLittle);
  while (at !== 0) {
    if (all.length === MostPictures) throw damaged("This TIFF has no end");
    const directory = readDirectory(view, at, { isLittle, longest: MostParts });
    all.push(directory);
    at = directory.next;
  }
  return all;
}

const first = (file: Uint8Array): TiffDirectory => {
  const [directory] = directoriesOf(file);
  if (!directory) throw damaged("This TIFF has no picture");
  return directory;
};

/** Where its pictures are, in the order of the file. */
const picturesIn = (file: Uint8Array) =>
  directoriesOf(file).flatMap(({ tags }) =>
    Parts.flatMap(([starts, lengths]) =>
      (tags.get(starts) ?? []).map((start, i) => ({
        start,
        end: start + (tags.get(lengths)?.[i] ?? 0),
      })),
    ),
  );

/** In an odd file, a tag can lie over the picture. */
function checkPictures(before: Uint8Array, after: Uint8Array) {
  const isRight = picturesIn(before).every(({ start, end }) =>
    Some.isSame(before.subarray(start, end), after.subarray(start, end)),
  );
  if (!isRight) throw damaged("Its tags lie over its picture");
}

const withXmp = (file: Uint8Array, xmp: Uint8Array): Uint8Array => {
  const main: TagChanges = new Map([
    [XmpTag, { type: ByteType, count: xmp.length, bytes: xmp }],
  ]);
  return Result.getOrThrow(editExif(file, { main, subs: [] }));
};

export const tiff: Container = {
  read(file) {
    const { entries } = first(file);
    if (SensorTags.some((tag) => entries.has(tag))) {
      throw damaged("It may be a photo from a sensor");
    }
    const packet = entries.get(XmpTag);
    return {
      exif: file,
      xmp: packet
        ? file.subarray(packet.valueAt, packet.valueAt + packet.count)
        : null,
    };
  },
  put(file, { exif = file, xmp }) {
    const after = xmp ? withXmp(exif, xmp) : exif;
    checkPictures(file, after);
    return new Uint8Array(after) satisfies Bytes;
  },
};
