import {
  AsciiExifType,
  ExifOffsetTagId,
  LongExifType,
  ShortExifType,
} from "../codec/exif/exif";

/** Builds small files that carry EXIF, in every container that can. */

export interface TiffEntry {
  readonly tag: number;
  /** Text, or a number stored as a short. */
  readonly value: string | number;
}

export interface TiffFixture {
  readonly littleEndian: boolean;
  readonly entries: readonly TiffEntry[];
  /** Entries of the directory the EXIF tag points at. */
  readonly nested?: readonly TiffEntry[];
}

const EntrySize = 12;
const directorySize = (entries: number) => 2 + entries * EntrySize + 4;

/** A TIFF: its directories come first, then the text that does not fit there. */
export function buildTiff(fixture: TiffFixture): Uint8Array<ArrayBuffer> {
  const { littleEndian: le, entries, nested = [] } = fixture;
  const nestedAt =
    8 + directorySize(entries.length + Math.min(1, nested.length));
  const textAt =
    nestedAt + (nested.length > 0 ? directorySize(nested.length) : 0);
  const encode = (text: string) => new TextEncoder().encode(`${text}\0`);
  const texts = [...entries, ...nested]
    .filter(({ value }) => typeof value === "string")
    .map(({ value }) => encode(value as string).length + 1);
  const bytes = new Uint8Array(texts.reduce((a, b) => a + b, textAt));
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode(le ? "II" : "MM"));
  view.setUint16(2, 42, le);
  view.setUint32(4, 8, le);

  let heap = textAt;
  const directory = (start: number, list: readonly TiffEntry[]) => {
    view.setUint16(start, list.length, le);
    list.forEach(({ tag, value }, i) => {
      const at = start + 2 + i * EntrySize;
      view.setUint16(at, tag, le);
      if (typeof value === "number") {
        const isPointer = tag === ExifOffsetTagId;
        view.setUint16(at + 2, isPointer ? LongExifType : ShortExifType, le);
        view.setUint32(at + 4, 1, le);
        if (isPointer) view.setUint32(at + 8, value, le);
        else view.setUint16(at + 8, value, le);
        return;
      }
      const text = encode(value);
      view.setUint16(at + 2, AsciiExifType, le);
      view.setUint32(at + 4, text.length, le);
      if (text.length <= 4) {
        bytes.set(text, at + 8);
        return;
      }
      // Values start on an even offset.
      heap += heap % 2;
      view.setUint32(at + 8, heap, le);
      bytes.set(text, heap);
      heap += text.length;
    });
  };
  directory(8, [
    ...entries,
    ...(nested.length > 0 ? [{ tag: ExifOffsetTagId, value: nestedAt }] : []),
  ]);
  if (nested.length > 0) directory(nestedAt, nested);
  return bytes;
}

const concat = (
  ...parts: ReadonlyArray<ArrayLike<number>>
): Uint8Array<ArrayBuffer> => {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
};

const ascii = (text: string) => new TextEncoder().encode(text);

function uint32(value: number, littleEndian: boolean): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, littleEndian);
  return bytes;
}

/** `before` is another segment, which readers must step over. */
export function wrapJpeg(tiff: Uint8Array, before = new Uint8Array()) {
  const segment = (marker: number, body: Uint8Array) => {
    const length = body.length + 2;
    return concat([0xff, marker, length >> 8, length & 0xff], body);
  };
  return concat(
    [0xff, 0xd8],
    segment(0xe0, before),
    segment(0xe1, concat(ascii("Exif\0\0"), tiff)),
    [0xff, 0xda, 0, 2, 0xff, 0xd9],
  );
}

export function wrapPng(tiff: Uint8Array, before = new Uint8Array()) {
  const chunk = (type: string, body: Uint8Array) =>
    concat(uint32(body.length, false), ascii(type), body, uint32(0, false));
  return concat(
    [0x89, ...ascii("PNG\r\n"), 0x1a, 0x0a],
    chunk("tEXt", before),
    chunk("eXIf", tiff),
  );
}

export function wrapWebp(tiff: Uint8Array, before = new Uint8Array()) {
  const chunk = (type: string, body: Uint8Array) =>
    concat(
      ascii(type),
      uint32(body.length, true),
      body,
      new Uint8Array(body.length % 2),
    );
  const body = concat(chunk("VP8 ", before), chunk("EXIF", tiff));
  return concat(
    ascii("RIFF"),
    uint32(body.length + 4, true),
    ascii("WEBP"),
    body,
  );
}

/** The same JPEG, that says this of itself. */
export const addExif = (jpeg: Uint8Array, tiff: Uint8Array) => {
  const [start, body] = [[0xff, 0xd8], concat(ascii("Exif\0\0"), tiff)];
  const length = body.length + 2;
  const segment = [0xff, 0xe1, length >> 8, length & 0xff];
  return concat(start, segment, body, jpeg.subarray(start.length));
};
