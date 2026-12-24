import type { ExifTagEntry, ExifType } from "./exif";
import {
  AsciiExifType,
  BigEndianness,
  DateTimeOriginalTagId,
  ExifOffsetTagId,
  ExposureTimeTagId,
  FNumberTagId,
  FocalLengthTagId,
  ISOTagId,
  LensModelTagId,
  LongExifType,
  MakeTagId,
  ModelTagId,
  RationalExifType,
  ShortExifType,
  sizeOf,
  SRationalExifType,
} from "./exif";

/**
 * EXIF for a new file, written from scratch. Only what is listed here goes
 * along: a copy of the original's could carry its thumbnail, which shows what a
 * crop took out, and the place it was taken.
 */

type Directory = ReadonlyMap<number, ExifType>;

const Main: Directory = new Map<number, ExifType>([
  [MakeTagId, AsciiExifType],
  [ModelTagId, AsciiExifType],
  [0x013b /* Artist */, AsciiExifType],
  [0x8298 /* Copyright */, AsciiExifType],
]);

const Details: Directory = new Map<number, ExifType>([
  [ExposureTimeTagId, RationalExifType],
  [FNumberTagId, RationalExifType],
  [ISOTagId, ShortExifType],
  [DateTimeOriginalTagId, AsciiExifType],
  [0x9011 /* Time zone of that */, AsciiExifType],
  [0x9204 /* Exposure compensation */, SRationalExifType],
  [FocalLengthTagId, RationalExifType],
  [0xa405 /* Focal length on 35 mm film */, ShortExifType],
  [0xa433 /* Lens make */, AsciiExifType],
  [LensModelTagId, AsciiExifType],
]);

/** The tags an exported photo keeps. */
export const keptTags: ReadonlyMap<number, ExifType> = new Map([
  ...Main,
  ...Details,
]);

/** 1/250 as it is, and other numbers in thousandths. */
function toFraction(value: number): readonly [number, number] {
  const inverse = Math.round(1 / value);
  if (value > 0 && Math.abs(value * inverse - 1) < 1e-4) return [1, inverse];
  return [Math.round(value * 1000), 1000];
}

const big = (size: number, write: (view: DataView) => void) => {
  const bytes = new Uint8Array(size);
  write(new DataView(bytes.buffer));
  return bytes;
};

/** The bytes of a value and how many it is; `null` for one that does not fit. */
function encode(type: ExifType, value: unknown) {
  if (type === AsciiExifType) {
    if (typeof value !== "string" || value === "") return null;
    const text = Uint8Array.from(`${value}\0`, (c) => c.charCodeAt(0));
    return { bytes: text, count: text.length };
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (type === ShortExifType) {
    if (!Number.isInteger(value) || value < 0 || value > 0xffff) return null;
    return { bytes: big(2, (view) => view.setUint16(0, value)), count: 1 };
  }
  if (type === LongExifType) {
    return { bytes: big(4, (view) => view.setUint32(0, value)), count: 1 };
  }
  const isSigned = type === SRationalExifType;
  const [top, bottom] = toFraction(value);
  const [low, high] = isSigned ? [-(2 ** 31), 2 ** 31 - 1] : [0, 2 ** 32 - 1];
  if (top < low || top > high || bottom > high) return null;
  const bytes = big(sizeOf(type), (view) => {
    if (isSigned) view.setInt32(0, top);
    else view.setUint32(0, top);
    view.setUint32(4, bottom);
  });
  return { bytes, count: 1 };
}

interface Entry {
  readonly tagId: number;
  readonly type: ExifType;
  readonly bytes: Uint8Array;
  readonly count: number;
}

function entriesOf(tags: readonly ExifTagEntry[], directory: Directory) {
  const entries = new Map<number, Entry>();
  for (const { tagId, value } of tags) {
    const type = directory.get(tagId);
    const encoded = type && encode(type, value);
    if (encoded) entries.set(tagId, { tagId, type, ...encoded });
  }
  return [...entries.values()];
}

const padded = (length: number) => length + (length % 2);

/** A directory and its values, for when it starts at `start`. */
function layOut(list: readonly Entry[], start: number): Uint8Array {
  // Readers expect them in order.
  const entries = [...list].sort((a, b) => a.tagId - b.tagId);
  const fixed = 2 + entries.length * 12 + 4;
  const heap = entries
    .filter(({ bytes }) => bytes.length > 4)
    .reduce((sum, { bytes }) => sum + padded(bytes.length), 0);
  const result = new Uint8Array(fixed + heap);
  const view = new DataView(result.buffer);
  view.setUint16(0, entries.length);
  let next = fixed;
  entries.forEach(({ tagId, type, bytes, count }, i) => {
    const at = 2 + i * 12;
    view.setUint16(at, tagId);
    view.setUint16(at + 2, type);
    view.setUint32(at + 4, count);
    if (bytes.length <= 4) {
      result.set(bytes, at + 8);
      return;
    }
    view.setUint32(at + 8, start + next);
    result.set(bytes, next);
    next += padded(bytes.length);
  });
  return result;
}

const Header = 8;

/** The tags that are kept, as EXIF; `null` when there are none. */
export function writeExif(
  tags: readonly ExifTagEntry[],
): Uint8Array<ArrayBuffer> | null {
  const main = entriesOf(tags, Main);
  const details = entriesOf(tags, Details);
  if (main.length + details.length === 0) return null;

  const pointTo = (offset: number): Entry => ({
    ...{ tagId: ExifOffsetTagId, type: LongExifType },
    ...encode(LongExifType, offset)!,
  });
  // Where the second directory starts does not change how long the first is.
  const detailsAt = Header + layOut([...main, pointTo(0)], Header).length;
  const first = layOut([...main, pointTo(detailsAt)], Header);
  const second = layOut(details, detailsAt);

  const result = new Uint8Array(detailsAt + second.length);
  const view = new DataView(result.buffer);
  view.setUint16(0, BigEndianness);
  view.setUint16(2, 42);
  view.setUint32(4, Header);
  result.set(first, Header);
  result.set(second, detailsAt);
  return result;
}

const StartOfImage = 2;
const LongestSegment = 0xffff;

/** Put these tags in a JPEG that has none. Its picture is not touched. */
export function withExif(jpeg: Blob, tags: readonly ExifTagEntry[]): Blob {
  const exif = writeExif(tags);
  const length = (exif?.length ?? 0) + 8;
  if (!exif || length > LongestSegment) return jpeg;
  const head = new Uint8Array([
    ...[0xff, 0xe1, length >> 8, length & 0xff],
    ...new TextEncoder().encode("Exif\0\0"),
  ]);
  return new Blob(
    [jpeg.slice(0, StartOfImage), head, exif, jpeg.slice(StartOfImage)],
    { type: jpeg.type },
  );
}
