import type { TiffDirectory } from "../tiff-directory";
import type { StarCount } from "./marks";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";
import { BigEndianness, LittleEndianness } from "../exif/exif";
import { readDirectory } from "../tiff-directory";
import { percentOf, RatingPercentTagId, RatingTagId } from "./marks";

/** Changes the stars in EXIF, and moves nothing that is in it. */

const Short = 3;
const TiffMark = 42;
const EntryLength = 12;

const damaged = (reason: string) => new NotesDamaged({ reason });

interface Read {
  readonly view: DataView<ArrayBuffer>;
  readonly isLittle: boolean;
  readonly directory: TiffDirectory;
  readonly start: number;
}

/** The first directory of a TIFF. Its numbers all have to be inside of it. */
export const readTiff = (
  tiff: Uint8Array<ArrayBuffer>,
): Result.Result<Read, NotesDamaged> =>
  Result.try({
    try: () => {
      const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
      const order = view.getUint16(0);
      const isLittle = order === LittleEndianness;
      if (!isLittle && order !== BigEndianness) {
        throw damaged("It does not start like EXIF");
      }
      if (view.getUint16(2, isLittle) !== TiffMark) {
        throw damaged("It does not start like EXIF");
      }
      const start = view.getUint32(4, isLittle);
      const directory = readDirectory(view, start, { isLittle });
      if (directory.damaged.size > 0) throw damaged("Its EXIF leads out of it");
      const { size } = directory.entries;
      if (size !== view.getUint16(start, isLittle)) {
        throw damaged("Its EXIF says something twice");
      }
      return { view, isLittle, directory, start };
    },
    catch: (cause) =>
      cause instanceof NotesDamaged ? cause : damaged(String(cause)),
  });

/**
 * Behind all there is, a copy of the first directory with one entry more. What
 * the entries point to stays in its place, also what only the camera can read.
 */
function withRating(
  tiff: Uint8Array<ArrayBuffer>,
  { view, isLittle, directory, start }: Read,
  stars: StarCount,
): Uint8Array<ArrayBuffer> {
  const count = directory.entries.size;
  const from = tiff.length + (tiff.length % 2);
  const added = new Uint8Array(from + 2 + (count + 1) * EntryLength + 4);
  added.set(tiff);
  const out = new DataView(added.buffer);
  out.setUint32(4, from, isLittle);
  out.setUint16(from, count + 1, isLittle);
  // They are in the order of their tags.
  const before = Array.from({ length: count }, (_, i) =>
    view.getUint16(start + 2 + i * EntryLength, isLittle),
  ).filter((tag) => tag < RatingTagId).length;
  const entriesAt = start + 2;
  const split = entriesAt + before * EntryLength;
  const end = entriesAt + count * EntryLength;
  added.set(tiff.subarray(entriesAt, split), from + 2);
  const at = from + 2 + before * EntryLength;
  out.setUint16(at, RatingTagId, isLittle);
  out.setUint16(at + 2, Short, isLittle);
  out.setUint32(at + 4, 1, isLittle);
  out.setUint16(at + 8, stars, isLittle);
  added.set(tiff.subarray(split, end), at + EntryLength);
  out.setUint32(added.length - 4, directory.next, isLittle);
  return added;
}

/** With these stars. They are only added where that is asked for. */
export const starsInExif = (
  exif: Uint8Array,
  stars: StarCount,
  { isAdding }: { readonly isAdding: boolean },
): Result.Result<Uint8Array<ArrayBuffer>, NotesDamaged> => {
  const tiff = new Uint8Array(exif);
  return Result.flatMap(readTiff(tiff), (read) => {
    const { view, isLittle, directory } = read;
    const known = [
      [RatingTagId, stars],
      [RatingPercentTagId, percentOf(stars)],
    ] as const;
    for (const [tag, value] of known) {
      const entry = directory.entries.get(tag);
      if (!entry) continue;
      if (entry.type !== Short || entry.count !== 1) {
        return Result.fail(damaged("Its EXIF has stars that are none"));
      }
      view.setUint16(entry.valueAt, value, isLittle);
    }
    // No stars said is as good as zero.
    const isThere = directory.entries.has(RatingTagId) || stars === 0;
    return Result.succeed(
      isThere || !isAdding ? tiff : withRating(tiff, read, stars),
    );
  });
};
