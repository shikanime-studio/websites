import type { FindJpeg, ReadBytes } from "../embedded-jpeg";
import type { TiffDirectory } from "../tiff-directory";
import { Effect } from "effect";
import { readDirectory } from "../tiff-directory";
import { ArwTag, isLittle } from "./arw";

/** Has the first directories of most files, so that one read finds them. */
export const HeadLength = 1 << 16;
/** More than a directory takes, without its longer values. */
const DirectoryLength = 1 << 12;
/** There are three or four; damaged ones can go in circles. */
const MostDirectories = 8;
/** The place and the length of a JPEG are single numbers. */
const Longest = 4;

function directoryIn(
  view: DataView,
  start: number,
  origin: number,
  little: boolean,
): TiffDirectory | null {
  try {
    const options = { isLittle: little, origin, longest: Longest };
    return readDirectory(view, start, options);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The directory at this place, without its longer lists. */
export const directoryAt = <E>(
  read: ReadBytes<E>,
  head: DataView,
  start: number,
): Effect.Effect<TiffDirectory | null, E> => {
  const little = isLittle(head);
  const end = start + DirectoryLength;
  return end <= head.byteLength || head.byteLength < HeadLength
    ? Effect.succeed(directoryIn(head, start, 0, little))
    : Effect.map(read({ start, end }), (view) =>
        directoryIn(view, 0, start, little),
      );
};

/** The largest of its JPEGs. Newer cameras add one as large as the photo. */
export const findArwJpeg: FindJpeg = Effect.fnUntraced(function* <E>(
  read: ReadBytes<E>,
) {
  const head = yield* read({ start: 0, end: HeadLength });
  if (head.byteLength < 8) return null;
  const found: Array<{ start: number; end: number }> = [];
  let orientation: number | undefined;
  let at = head.getUint32(4, isLittle(head));
  for (let i = 0; i < MostDirectories && at > 0; i++) {
    const directory = yield* directoryAt(read, head, at);
    if (!directory) break;
    const { tags, next } = directory;
    // Only the first directory is about the photo.
    if (i === 0) orientation = tags.get(ArwTag.orientation)?.[0];
    const start = tags.get(ArwTag.jpegOffset)?.[0] ?? 0;
    const length = tags.get(ArwTag.jpegLength)?.[0] ?? 0;
    if (start > 0 && length > 0) found.push({ start, end: start + length });
    at = next;
  }
  const [largest] = found.sort((a, b) => b.end - b.start - (a.end - a.start));
  return largest ? { ...largest, orientation } : null;
});
