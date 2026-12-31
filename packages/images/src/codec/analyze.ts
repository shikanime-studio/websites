import type {
  Analysis,
  DataReader,
  Field,
  FieldKind,
  Segment,
} from "./analysis";
import { fieldWidth } from "./analysis";
import {
  AsciiExifType,
  BigEndianness,
  LittleEndianness,
  LongExifType,
  ShortExifType,
} from "./exif/exif";
import { CfaLength } from "./raf/raf";
import { analyzeRafHeader } from "./raf/raf-header";

/** The tags an edit can name. Tags the file does not carry are not mapped. */
const TagNames: ReadonlyMap<number, string> = new Map([
  [0x010e, "imageDescription"],
  [0x010f, "make"],
  [0x0110, "model"],
  [0x0112, "orientation"],
  [0x0131, "software"],
  [0x0132, "dateTime"],
  [0x013b, "artist"],
  [0x8298, "copyright"],
  [0x8827, "iso"],
  [0x9003, "dateTimeOriginal"],
  [0x9004, "dateTimeDigitized"],
  [0xa433, "lensMake"],
  [0xa434, "lensModel"],
]);

const EditableIds: ReadonlySet<string> = new Set(TagNames.values());

/**
 * Whether a field is the user's to change. The others, such as the length of a
 * segment, hold the file together.
 */
export const isEditable = (id: string): boolean => EditableIds.has(id);

const ExifIfdTag = 0x8769;

/** Up to and including the last offset that `analyzeRafHeader` reads. */
const RafHeaderLength = CfaLength + 4;

const IntegerKinds: ReadonlyMap<number, FieldKind> = new Map([
  [ShortExifType, "u16"],
  [LongExifType, "u32"],
]);

/** A TIFF structure within a file. */
interface TiffPlace {
  readonly view: DataReader;
  readonly base: number;
  readonly end: number;
  readonly segment: string;
  readonly isLittle: boolean;
}

/** An entry of a TIFF directory, with where its value or its offset is. */
interface TiffEntry {
  readonly tag: number;
  readonly type: number;
  readonly length: number;
  readonly entry: number;
  readonly slot: number;
}

const entryAt = ({ view, isLittle }: TiffPlace, entry: number): TiffEntry => ({
  tag: view.getUint16(entry, isLittle),
  type: view.getUint16(entry + 2, isLittle),
  length: view.getUint32(entry + 4, isLittle),
  entry,
  slot: entry + 8,
});

/** The field of an entry, or nothing when it is none that we know. */
function fieldOf(
  { view, base, end, segment, isLittle }: TiffPlace,
  { tag, type, length, entry, slot }: TiffEntry,
): Field | undefined {
  const id = TagNames.get(tag);
  if (!id) return undefined;
  const place = { endian: isLittle ? "le" : "be", segment } as const;

  if (type === AsciiExifType && length > 0) {
    // Four bytes or fewer live in the entry itself, more live elsewhere.
    const offset = length > 4 ? base + view.getUint32(slot, isLittle) : slot;
    if (offset + length > end) return undefined;
    const reference = { base, pointerAt: slot, countAt: entry + 4 };
    return {
      ...{ id, kind: "ascii", offset, reserved: length },
      ...{ ...place, reference },
    };
  }
  const kind = length === 1 ? IntegerKinds.get(type) : undefined;
  if (!kind) return undefined;
  return { id, kind, offset: slot, reserved: fieldWidth(kind), ...place };
}

/** The fields of a directory, and of the EXIF one that it leads to. */
function directoryFields(
  tiff: TiffPlace,
  directory: number,
  isNested = false,
): Field[] {
  const { view, base, end, isLittle } = tiff;
  if (directory < base + 8 || directory + 2 > end) return [];
  const count = view.getUint16(directory, isLittle);
  const fields: Field[] = [];
  for (let index = 0; index < count; index++) {
    const at = directory + 2 + index * 12;
    if (at + 12 > end) break;
    const entry = entryAt(tiff, at);
    if (entry.tag !== ExifIfdTag) {
      const field = fieldOf(tiff, entry);
      if (field) fields.push(field);
    } else if (!isNested) {
      const exif = base + view.getUint32(entry.slot, isLittle);
      fields.push(...directoryFields(tiff, exif, true));
    }
  }
  return fields;
}

/**
 * Map the known tags of a TIFF structure. Offsets inside it are relative to
 * `base`; anything pointing outside `[base, end)` is skipped, not trusted.
 */
function tiffFields(
  view: DataReader,
  base: number,
  end: number,
  segment: string,
): Field[] {
  if (end - base < 8) return [];
  const order = view.getUint16(base);
  if (order !== LittleEndianness && order !== BigEndianness) return [];
  const isLittle = order === LittleEndianness;
  if (view.getUint16(base + 2, isLittle) !== 42) return [];
  const tiff = { view, base, end, segment, isLittle };
  return directoryFields(tiff, base + view.getUint32(base + 4, isLittle));
}

const toMap = (fields: readonly Field[]): Map<string, Field> =>
  new Map(fields.map((field) => [field.id, field]));

/** "Exif" and two zeros, which other data in the same marker lacks. */
const saysExif = (view: DataReader, at: number): boolean =>
  view.getUint32(at) === 0x45786966 && view.getUint16(at + 4) === 0;

/** The EXIF block of the JPEG in `[start, end)`, or nothing when it has none. */
function jpegExif(
  view: DataReader,
  start: number,
  end: number,
  growable: boolean,
): { fields: Field[]; segments: Segment[] } {
  const none = { fields: [], segments: [] };
  if (end - start < 4 || view.getUint16(start) !== 0xffd8) return none;

  let at = start + 2;
  while (at + 4 <= end) {
    const marker = view.getUint16(at);
    // Metadata comes before the image data, which starts at SOS.
    if (marker < 0xff01 || marker === 0xffda) return none;
    const lengthAt = at + 2;
    const length = view.getUint16(lengthAt);
    if (length < 2 || lengthAt + length > end) return none;
    if (marker === 0xffe1 && length >= 16 && saysExif(view, lengthAt + 2)) {
      const fields = tiffFields(view, lengthAt + 8, lengthAt + length, "exif");
      return {
        fields: [
          ...fields,
          {
            id: "exifLength",
            kind: "u16",
            offset: lengthAt,
            reserved: 2,
            endian: "be",
          },
        ],
        // A JPEG segment's length counts its own two bytes.
        segments: [
          {
            id: "exif",
            start: lengthAt,
            length,
            lengthField: "exifLength",
            growable,
          },
        ],
      };
    }
    at = lengthAt + length;
  }
  return none;
}

export function analyzeJpeg(view: DataReader): Analysis {
  const { fields, segments } = jpegExif(view, 0, view.byteLength, true);
  return {
    format: "jpeg",
    byteLength: view.byteLength,
    endian: "be",
    fields: toMap(fields),
    segments,
  };
}

/** A TIFF is its own container: a value that grows goes to the end of the file. */
export const analyzeTiff = (view: DataReader): Analysis =>
  analyzeWhole(view, true);

/**
 * An ARW is a TIFF whose values can be rewritten but not grown: Sony's own tags
 * hold offsets that this package does not know about.
 */
export const analyzeArw = (view: DataReader): Analysis =>
  analyzeWhole(view, false);

function analyzeWhole(view: DataReader, growable: boolean): Analysis {
  const fields = tiffFields(view, 0, view.byteLength, "file");
  return {
    format: "tiff",
    byteLength: view.byteLength,
    endian: fields[0]?.endian ?? "le",
    fields: toMap(fields),
    segments: [{ id: "file", start: 0, length: view.byteLength, growable }],
  };
}

/**
 * A RAF keeps its EXIF in the embedded JPEG. Values can be rewritten but not
 * grown: that would move the sensor data, and the header may hold offsets to
 * it that this package does not know about.
 */
export function analyzeRaf(view: DataReader): Analysis {
  const { byteLength } = view;
  if (byteLength < RafHeaderLength) {
    const fields = new Map<string, Field>();
    return { format: "raf", byteLength, endian: "be", fields, segments: [] };
  }
  const header = analyzeRafHeader(view);
  const jpeg = header.segments.find((segment) => segment.id === "jpeg");
  const exif =
    jpeg && jpeg.start + jpeg.length <= view.byteLength
      ? jpegExif(view, jpeg.start, jpeg.start + jpeg.length, false)
      : { fields: [], segments: [] };
  return {
    ...header,
    fields: new Map([...header.fields, ...toMap(exif.fields)]),
    segments: [...header.segments, ...exif.segments],
  };
}

/** Map a file by its type; `null` for formats that cannot be written yet. */
export function analyze(
  view: DataReader,
  mimeType: string | undefined,
): Analysis | null {
  switch (mimeType) {
    case "image/jpeg":
      return analyzeJpeg(view);
    case "image/tiff":
      return analyzeTiff(view);
    case "image/x-sony-arw":
      return analyzeArw(view);
    case "image/x-fujifilm-raf":
      return analyzeRaf(view);
    default:
      return null;
  }
}
