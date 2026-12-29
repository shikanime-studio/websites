/**
 * Photo container analysis: the immutable description of where every field
 * lives inside an image file.
 *
 * The reader/writer in `mutate.ts` never owns the bytes. It takes a view plus
 * one of these descriptors and produces a plan — so the same analysis can be
 * cached, shared, persisted or compared without touching the file.
 */

/** The image containers this package speaks. Not a general binary toolkit. */
export type PhotoFormat = "raf" | "jpeg" | "tiff" | "png" | "webp";

export type Endian = "le" | "be";

/** What an analyze step needs: a native `DataView` or a `FileDataView`. */
export interface DataReader {
  readonly byteLength: number;
  getUint8: (offset: number) => number;
  getUint16: (offset: number, littleEndian?: boolean) => number;
  getUint32: (offset: number, littleEndian?: boolean) => number;
}

export type FieldKind = "u8" | "u16" | "u32" | "i32" | "ascii";

export interface Field {
  readonly id: string;
  readonly kind: FieldKind;
  /** Absolute offset from the start of the view. */
  readonly offset: number;
  /** Bytes reserved for the value: the ceiling for in-place writes. */
  readonly reserved: number;
  readonly endian: Endian;
  /** Segment this value lives in; relocation needs a container to grow into. */
  readonly segment?: string;
  /** How the container finds this value, patched when the value moves. */
  readonly reference?: ValueReference;
}

/** A TIFF entry's own record of its value: a count and a relative pointer. */
export interface ValueReference {
  /** What the stored pointer is relative to. */
  readonly base: number;
  readonly pointerAt: number;
  readonly countAt: number;
}

export interface Segment {
  readonly id: string;
  readonly start: number;
  readonly length: number;
  /** Field that stores this segment's length, patched when the segment moves. */
  readonly lengthField?: string;
  readonly checksum?: "crc32";
  /** Whether a value may be appended at the end of this segment. */
  readonly growable?: boolean;
}

export interface Analysis {
  readonly format: PhotoFormat;
  readonly byteLength: number;
  readonly endian: Endian;
  readonly fields: ReadonlyMap<string, Field>;
  readonly segments: readonly Segment[];
}

type IntegerKind = Exclude<FieldKind, "ascii">;

/** How a whole number is stored, and which ones fit. */
export interface Integer {
  readonly width: number;
  readonly min: number;
  readonly max: number;
  readonly get: (view: DataView, littleEndian: boolean) => number;
  readonly set: (view: DataView, value: number, littleEndian: boolean) => void;
}

const integers: Readonly<Record<IntegerKind, Integer>> = {
  u8: {
    width: 1,
    min: 0,
    max: 0xff,
    get: (view) => view.getUint8(0),
    set: (view, value) => view.setUint8(0, value),
  },
  u16: {
    width: 2,
    min: 0,
    max: 0xffff,
    get: (view, le) => view.getUint16(0, le),
    set: (view, value, le) => view.setUint16(0, value, le),
  },
  u32: {
    width: 4,
    min: 0,
    max: 0xffffffff,
    get: (view, le) => view.getUint32(0, le),
    set: (view, value, le) => view.setUint32(0, value, le),
  },
  i32: {
    width: 4,
    min: -0x80000000,
    max: 0x7fffffff,
    get: (view, le) => view.getInt32(0, le),
    set: (view, value, le) => view.setInt32(0, value, le),
  },
};

/** How a field of this kind stores numbers; `null` for one that holds text. */
export const integerOf = (kind: FieldKind): Integer | null =>
  kind === "ascii" ? null : integers[kind];

export const fieldWidth = (kind: FieldKind): number =>
  integerOf(kind)?.width ?? 0;

interface Range {
  readonly start: number;
  readonly end: number;
}

const rangeOf = (start: number, length: number): Range => ({
  start,
  end: start + length,
});

const isWithin = (inner: Range, outer: Range): boolean =>
  inner.start >= outer.start && inner.end <= outer.end;

const spell = ({ start, end }: Range): string => `[${start}, ${end})`;

const when = (isWrong: boolean, problem: string): readonly string[] =>
  isWrong ? [problem] : [];

function problemsOfField(field: Field, analysis: Analysis): readonly string[] {
  const { id, reserved } = field;
  const width = fieldWidth(field.kind);
  const range = rangeOf(field.offset, reserved);
  const segment = analysis.segments.find((s) => s.id === field.segment);
  const whole = rangeOf(0, analysis.byteLength);
  const home = segment ? rangeOf(segment.start, segment.length) : range;
  return [
    ...when(
      reserved < width,
      `field ${id}: reserved ${reserved} < width ${width}`,
    ),
    ...when(
      Boolean(field.segment) && !segment,
      `field ${id}: unknown segment ${field.segment}`,
    ),
    ...when(
      !isWithin(range, home),
      `field ${id}: ${spell(range)} outside segment ${field.segment} ${spell(home)}`,
    ),
    ...when(
      !isWithin(range, whole),
      `field ${id}: ${spell(range)} outside ${analysis.byteLength} bytes`,
    ),
  ];
}

function problemsOfSegment(
  { id, start, length, lengthField }: Segment,
  { byteLength, fields }: Analysis,
): readonly string[] {
  const range = rangeOf(start, length);
  return [
    ...when(
      !isWithin(range, rangeOf(0, byteLength)),
      `segment ${id}: ${spell(range)} outside ${byteLength} bytes`,
    ),
    ...when(
      Boolean(lengthField) && !fields.has(lengthField!),
      `segment ${id}: length field ${lengthField} is not declared`,
    ),
  ];
}

/**
 * Invariants every analysis must satisfy before it is used for a write.
 * Returns human-readable problems; an empty array means the descriptor is sound.
 */
export const validate = (analysis: Analysis): readonly string[] => [
  ...[...analysis.fields.values()].flatMap((field) =>
    problemsOfField(field, analysis),
  ),
  ...analysis.segments.flatMap((segment) =>
    problemsOfSegment(segment, analysis),
  ),
];
