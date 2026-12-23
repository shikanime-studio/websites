import type { RafDataView } from "./raf";
import { cameraToSrgb } from "./camera-color";

/** What a pixel of the sensor measures. */
export const Cfa = { red: 0, green: 1, blue: 2 } as const;

/** Sensor data, with all it takes to turn it into a color image. */
export interface SensorImage {
  /** The recorded area, whose pixels `data` holds row by row. */
  readonly width: number;
  readonly height: number;
  readonly data: Uint16Array<ArrayBuffer>;
  /** The part of it that is the photo. */
  readonly crop: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** Which color each pixel measures: 6 by 6, repeated from the top left. */
  readonly pattern: readonly number[];
  readonly black: number;
  readonly white: number;
  /** What to multiply red, green and blue by so that gray is gray. */
  readonly whiteBalance: readonly [number, number, number];
  /** Balanced camera colors to linear sRGB, row by row. */
  readonly colorMatrix: readonly number[];
}

export type SensorResult =
  | { readonly ok: true; readonly image: SensorImage }
  | { readonly ok: false; readonly reason: "malformed" | "compressed" };

const HeaderTag = {
  fullSize: 0x100,
  cropOrigin: 0x110,
  croppedSize: 0x111,
  pattern: 0x131,
  whiteBalance: 0x2ff0,
} as const;

/** The sensor block is itself a small TIFF file, whose directory is this. */
const SensorTag = {
  directory: 0xf000,
  width: 0xf001,
  height: 0xf002,
  bits: 0xf003,
  offset: 0xf007,
  length: 0xf008,
  black: 0xf00a,
  whiteBalance: 0xf00e,
} as const;

const ModelOffset = 28;
const ModelLength = 32;

/** Red and green over green and blue: every Fujifilm that is not X-Trans. */
const Bayer = Array.from({ length: 36 }, (_, i) =>
  (Math.floor(i / 6) % 2) + (i % 2),
);

function readModel(view: DataView): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + ModelOffset, ModelLength);
  return new TextDecoder().decode(bytes).split("\0", 1)[0]!.trim();
}

/** Tag to position of its value, for the big-endian list in the CFA header. */
function headerTags(view: DataView): Map<number, number> {
  const tags = new Map<number, number>();
  const count = view.getUint32(0);
  let offset = 4;
  for (let i = 0; i < count && offset + 4 <= view.byteLength; i++) {
    tags.set(view.getUint16(offset), offset + 4);
    offset += 4 + view.getUint16(offset + 2);
  }
  return tags;
}

/** The numbers of every entry of a TIFF directory, short or long. */
function directory(view: DataView, start: number): Map<number, number[]> {
  const entries = new Map<number, number[]>();
  const count = view.getUint16(start, true);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * 12;
    const isShort = view.getUint16(entry + 2, true) === 3;
    const length = view.getUint32(entry + 4, true);
    const width = isShort ? 2 : 4;
    const at =
      length * width <= 4 ? entry + 8 : view.getUint32(entry + 8, true);
    if (length > 64 || at + length * width > view.byteLength) continue;
    const values = Array.from({ length }, (_, n) =>
      isShort
        ? view.getUint16(at + n * 2, true)
        : view.getUint32(at + n * 4, true),
    );
    entries.set(view.getUint16(entry, true), values);
  }
  return entries;
}

interface SensorBlock {
  readonly width: number;
  readonly height: number;
  readonly bits: number;
  readonly offset: number;
  readonly length: number;
  readonly black: number;
  /** Green, red, blue. */
  readonly whiteBalance: number[] | undefined;
}

const LittleEndianTiff = 0x49492a00;

function readBlock(cfa: DataView, header: DataView): SensorBlock | null {
  const isTiff =
    cfa.byteLength > 8 && cfa.getUint32(0) === LittleEndianTiff;
  if (isTiff) {
    const root = directory(cfa, cfa.getUint32(4, true));
    const [start] = root.get(SensorTag.directory) ?? [];
    if (start === undefined) return null;
    const entries = directory(cfa, start);
    const one = (tag: number) => entries.get(tag)?.[0];
    const [width, height] = [one(SensorTag.width), one(SensorTag.height)];
    const [offset, length] = [one(SensorTag.offset), one(SensorTag.length)];
    if (!width || !height || !offset || !length) return null;
    const blacks = entries.get(SensorTag.black) ?? [0];
    return {
      width,
      height,
      bits: one(SensorTag.bits) ?? 14,
      offset,
      length,
      black: blacks.reduce((sum, value) => sum + value, 0) / blacks.length,
      whiteBalance: entries.get(SensorTag.whiteBalance),
    };
  }

  // Older cameras: bare pixels, sized by the header.
  const size = headerTags(header).get(HeaderTag.fullSize);
  if (size === undefined) return null;
  return {
    height: header.getUint16(size),
    width: header.getUint16(size + 2),
    bits: 14,
    offset: 0,
    length: cfa.byteLength,
    black: 0,
    whiteBalance: undefined,
  };
}

/** Read the sensor data of a RAF. Compressed files are recognised, not read. */
export function readSensor(view: RafDataView<ArrayBuffer>): SensorResult {
  const malformed = { ok: false, reason: "malformed" } as const;
  const header = view.getCfaHeader();
  const cfa = view.getCfa();
  if (!header || !cfa) return malformed;
  try {
    const block = readBlock(cfa, header);
    if (!block) return malformed;
    const { width, height, bits, offset, length } = block;
    const count = width * height;
    // Packed and compressed data both take less than two bytes per pixel.
    if (length < count * 2) return { ok: false, reason: "compressed" };
    if (offset + count * 2 > cfa.byteLength) return malformed;

    const start = cfa.byteOffset + offset;
    const data =
      start % 2 === 0
        ? new Uint16Array(cfa.buffer as ArrayBuffer, start, count)
        : new Uint16Array(cfa.buffer.slice(start, start + count * 2) as ArrayBuffer);

    const tags = headerTags(header);
    const pair = (tag: number): [number, number] | null => {
      const at = tags.get(tag);
      return at === undefined
        ? null
        : [header.getUint16(at), header.getUint16(at + 2)];
    };
    const [y, x] = pair(HeaderTag.cropOrigin) ?? [0, 0];
    const [cropHeight, cropWidth] =
      pair(HeaderTag.croppedSize) ?? [height, width];

    const patternAt = tags.get(HeaderTag.pattern);
    // Stored backwards.
    const pattern =
      patternAt === undefined
        ? Bayer
        : Array.from({ length: 36 }, (_, i) => header.getUint8(patternAt + 35 - i) & 3);

    // Green, red, blue in the sensor block; green, red, green, blue before.
    const balanceAt = tags.get(HeaderTag.whiteBalance);
    let [green, red, blue] = block.whiteBalance ?? [];
    if (!green && balanceAt !== undefined) {
      green = header.getUint16(balanceAt);
      red = header.getUint16(balanceAt + 2);
      blue = header.getUint16(balanceAt + 6);
    }

    return {
      ok: true,
      image: {
        width,
        height,
        data,
        crop: {
          x,
          y,
          width: Math.min(cropWidth, width - x),
          height: Math.min(cropHeight, height - y),
        },
        pattern,
        black: block.black,
        white: 2 ** bits - 1,
        whiteBalance:
          green && red && blue ? [red / green, 1, blue / green] : [1, 1, 1],
        colorMatrix: cameraToSrgb(readModel(view)),
      },
    };
  } catch (error) {
    // An offset that leads outside the file.
    if (error instanceof RangeError) return malformed;
    throw error;
  }
}
