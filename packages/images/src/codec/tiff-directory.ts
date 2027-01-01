/** How to read a number, by its TIFF type. */
interface NumberType {
  readonly width: number;
  readonly read: (view: DataView, at: number, isLittle: boolean) => number;
}

const Byte: NumberType = { width: 1, read: (view, at) => view.getUint8(at) };
const Short: NumberType = {
  width: 2,
  read: (view, at, isLittle) => view.getUint16(at, isLittle),
};
const Long: NumberType = {
  width: 4,
  read: (view, at, isLittle) => view.getUint32(at, isLittle),
};
const Rational: NumberType = {
  width: 8,
  read: (view, at, isLittle) =>
    view.getUint32(at, isLittle) / view.getUint32(at + 4, isLittle),
};
const SignedByte: NumberType = {
  width: 1,
  read: (view, at) => view.getInt8(at),
};
const SignedShort: NumberType = {
  width: 2,
  read: (view, at, isLittle) => view.getInt16(at, isLittle),
};
const SignedRational: NumberType = {
  width: 8,
  read: (view, at, isLittle) =>
    view.getInt32(at, isLittle) / view.getInt32(at + 4, isLittle),
};

const Double: NumberType = {
  width: 8,
  read: (view, at, isLittle) => view.getFloat64(at, isLittle),
};

/** The others are read as longs. */
const NumberTypes: Readonly<Record<number, NumberType>> = {
  1: Byte,
  2: Byte,
  3: Short,
  5: Rational,
  6: SignedByte,
  7: Byte,
  8: SignedShort,
  10: SignedRational,
  12: Double,
  // Text in UTF-8, since EXIF 3.
  129: Byte,
};

/** The numbers of a directory, by tag. A text is its bytes. */
export type Tags = ReadonlyMap<number, readonly number[]>;

/** Where an entry is, and where its numbers are, in the view. */
export interface TiffEntry {
  readonly at: number;
  readonly type: number;
  readonly count: number;
  readonly valueAt: number;
}

export interface TiffDirectory {
  readonly tags: Tags;
  /** Every entry, also those that are left out of the tags. */
  readonly entries: ReadonlyMap<number, TiffEntry>;
  /** Tags whose numbers would be outside of the view. */
  readonly damaged: ReadonlySet<number>;
  /** Where the next one is, or 0. */
  readonly next: number;
}

export interface DirectoryOptions {
  readonly isLittle: boolean;
  /** Where in the file the view starts, when offsets count from there. */
  readonly origin?: number;
  /** Lists with more numbers than this are left out. */
  readonly longest?: number;
}

const EntryLength = 12;

/**
 * Every entry of a TIFF directory whose numbers can be read. Throws a
 * `RangeError` when the directory itself is outside of the view.
 */
export function readDirectory(
  view: DataView,
  start: number,
  { isLittle, origin = 0, longest = 1024 }: DirectoryOptions,
): TiffDirectory {
  const tags = new Map<number, number[]>();
  const entries = new Map<number, TiffEntry>();
  const damaged = new Set<number>();
  const count = view.getUint16(start, isLittle);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * EntryLength;
    const tag = view.getUint16(entry, isLittle);
    const type = view.getUint16(entry + 2, isLittle);
    const { width, read } = NumberTypes[type] ?? Long;
    const length = view.getUint32(entry + 4, isLittle);
    const valueAt =
      length * width <= 4
        ? entry + 8
        : view.getUint32(entry + 8, isLittle) - origin;
    entries.set(tag, { at: entry, type, count: length, valueAt });
    const isInside =
      valueAt >= 0 && valueAt + length * width <= view.byteLength;
    if (!isInside) damaged.add(tag);
    if (length > longest || !isInside) continue;
    tags.set(
      tag,
      Array.from({ length }, (_, n) =>
        read(view, valueAt + n * width, isLittle),
      ),
    );
  }
  const end = start + 2 + count * EntryLength;
  const hasNext = end + 4 <= view.byteLength;
  return {
    tags,
    entries,
    damaged,
    next: hasNext ? view.getUint32(end, isLittle) : 0,
  };
}

/** The text of a tag, up to its end mark. */
export function textOf(tags: Tags, tag: number): string {
  const bytes = tags.get(tag) ?? [];
  const end = bytes.indexOf(0);
  const text = bytes.slice(0, end === -1 ? bytes.length : end);
  return String.fromCharCode(...text).trim();
}
