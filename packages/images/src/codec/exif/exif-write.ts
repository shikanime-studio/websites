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
  SRationalExifType,
} from "./exif";

/**
 * EXIF for a new file, written from scratch. Only what is listed here goes
 * along: a copy of the original's could carry its thumbnail, which shows what a
 * crop took out, and the place it was taken.
 */

type Directory = ReadonlyMap<number, ExifType>;

const [XResolution, YResolution, ResolutionUnit] = [282, 283, 296] as const;

export const DescriptionTagId = 0x010e;
export const ArtistTagId = 0x013b;
export const CopyrightTagId = 0x8298;

const Main: Directory = new Map<number, ExifType>([
  [MakeTagId, AsciiExifType],
  [ModelTagId, AsciiExifType],
  [XResolution, RationalExifType],
  [YResolution, RationalExifType],
  [ResolutionUnit, ShortExifType],
  [DescriptionTagId, AsciiExifType],
  [ArtistTagId, AsciiExifType],
  [CopyrightTagId, AsciiExifType],
]);

/** By whom it was taken, and who may use it. */
export const rightsTags: ReadonlySet<number> = new Set([
  ArtistTagId,
  CopyrightTagId,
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

const Inches = 2;

/** So many pixels to an inch. */
export const resolutionTags = (value: number): ExifTagEntry[] => [
  { tagId: XResolution, value },
  { tagId: YResolution, value },
  { tagId: ResolutionUnit, value: Inches },
];

/** The tags an exported photo has. */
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

/** The bytes of a tag, and how many values they are. */
export interface Encoded {
  readonly bytes: Uint8Array;
  readonly count: number;
}

const one = (size: number, write: (view: DataView) => void): Encoded => ({
  bytes: big(size, write),
  count: 1,
});

const encodeText = (value: unknown): Encoded | null => {
  if (typeof value !== "string" || value === "") return null;
  const bytes = Uint8Array.from(`${value}\0`, (c) => c.charCodeAt(0));
  return { bytes, count: bytes.length };
};

const number =
  (encode: (value: number) => Encoded | null) =>
  (value: unknown): Encoded | null =>
    typeof value === "number" && Number.isFinite(value) ? encode(value) : null;

const isShort = (value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= 0xffff;

/** Two longs, of which the first can be negative if the fraction is signed. */
const fraction = (
  min: number,
  max: number,
  setLong: (view: DataView, at: number, value: number) => void,
) =>
  number((value) => {
    const [top, bottom] = toFraction(value);
    if (top < min || top > max || bottom > max) return null;
    return one(8, (view) => {
      setLong(view, 0, top);
      setLong(view, 4, bottom);
    });
  });

const encodeLong = (value: number): Encoded =>
  one(4, (view) => view.setUint32(0, value));

/** The bytes of a value and how many it is; `null` for one that does not fit. */
const encoders: ReadonlyMap<ExifType, (value: unknown) => Encoded | null> =
  new Map([
    [AsciiExifType, encodeText],
    [
      ShortExifType,
      number((value) =>
        isShort(value) ? one(2, (view) => view.setUint16(0, value)) : null,
      ),
    ],
    [LongExifType, number(encodeLong)],
    [
      RationalExifType,
      fraction(0, 2 ** 32 - 1, (view, at, value) => view.setUint32(at, value)),
    ],
    [
      SRationalExifType,
      fraction(-(2 ** 31), 2 ** 31 - 1, (view, at, value) =>
        view.setInt32(at, value),
      ),
    ],
  ]);

export interface Entry extends Encoded {
  readonly tagId: number;
  /** An `ExifType`, or another that only the files of TIFF have. */
  readonly type: number;
  /** Where its bytes are, for ones that are in the file already. */
  readonly at?: number;
}

function entriesOf(tags: readonly ExifTagEntry[], directory: Directory) {
  const entries = new Map<number, Entry>();
  for (const { tagId, value } of tags) {
    const type = directory.get(tagId);
    const encoded = type && encoders.get(type)?.(value);
    if (encoded) entries.set(tagId, { tagId, type, ...encoded });
  }
  return [...entries.values()];
}

const padded = (length: number) => length + (length % 2);

/** A directory and its values, for when it starts at `start`. */
export function layOut(list: readonly Entry[], start: number): Uint8Array {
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
  entries.forEach(({ tagId, type, bytes, count, at: place }, i) => {
    const at = 2 + i * 12;
    view.setUint16(at, tagId);
    view.setUint16(at + 2, type);
    view.setUint32(at + 4, count);
    if (place !== undefined) {
      view.setUint32(at + 8, place);
      return;
    }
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

/** What goes in the first directory of a file, and what in the one for EXIF. */
export const splitTags = (tags: readonly ExifTagEntry[]) => ({
  main: entriesOf(tags, Main),
  details: entriesOf(tags, Details),
});

const Header = 8;

/** The tags that are kept, as EXIF; `null` when there are none. */
export function writeExif(
  tags: readonly ExifTagEntry[],
): Uint8Array<ArrayBuffer> | null {
  const { main, details } = splitTags(tags);
  if (main.length + details.length === 0) return null;

  const pointTo = (offset: number): Entry => ({
    ...{ tagId: ExifOffsetTagId, type: LongExifType },
    ...encodeLong(offset),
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
