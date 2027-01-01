import type { LensReading } from "../sensor/lens-profile";
import type { SensorImage, SensorProblem } from "../sensor/sensor";
import type { RafDataView } from "./raf";
import { Result } from "effect";
import { NoLens } from "../sensor/lens-profile";
import {
  Cfa,
  haveBits,
  isSensible,
  packedLengthOf,
  patternOf,
  plainPixels,
  unpackPixels,
} from "../sensor/sensor";
import { readDirectory } from "../tiff-directory";
import { rafToSrgb } from "./raf-color";
import { readCompressedHeader, readCompressedPixels } from "./raf-compressed";
import { readLens } from "./raf-lens";

const HeaderTag = {
  fullSize: 0x100,
  cropOrigin: 0x110,
  croppedSize: 0x111,
  layout: 0x130,
  pattern: 0x131,
  whiteBalance: 0x2ff0,
} as const;

/** The sensor block is itself a small TIFF file, whose directory is this. */
const SensorTag = {
  directory: 0xf000,
  width: 0xf001,
  height: 0xf002,
  bits: 0xf003,
  bitOrder: 0xf006,
  offset: 0xf007,
  length: 0xf008,
  black: 0xf00a,
  whiteBalance: 0xf00e,
} as const;

const ModelOffset = 28;
const ModelLength = 32;

/** What the low two bits of a layout byte stand for. */
const LayoutColors = [Cfa.blue, Cfa.green, Cfa.red, Cfa.green];
/** Red and green over green and blue, as cameras without the tag have it. */
const DefaultLayout = [2, 3, 1, 0];

function readModel(view: DataView): string {
  const bytes = new Uint8Array(
    view.buffer,
    view.byteOffset + ModelOffset,
    ModelLength,
  );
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

interface SensorBlock {
  readonly width: number;
  readonly height: number;
  readonly bits: number;
  /** Packed pixels start at the high bit of each word, not the low one. */
  readonly highBitFirst: boolean;
  readonly offset: number;
  readonly length: number;
  readonly black: number;
  /** Green, red, blue. */
  readonly whiteBalance: readonly number[] | undefined;
  readonly lens: LensReading;
}

const LittleEndianTiff = 0x49492a00;
const LittleEndian = { isLittle: true };

/** What the small TIFF file in front of the pixels says of them. */
function readTiffBlock(cfa: DataView): SensorBlock | null {
  const root = readDirectory(cfa, cfa.getUint32(4, true), LittleEndian).tags;
  const [start] = root.get(SensorTag.directory) ?? [];
  if (start === undefined) return null;
  const entries = readDirectory(cfa, start, LittleEndian).tags;
  const one = (tag: number) => entries.get(tag)?.[0];
  const [width, height] = [one(SensorTag.width), one(SensorTag.height)];
  const [offset, length] = [one(SensorTag.offset), one(SensorTag.length)];
  if (!width || !height || !offset || !length) return null;
  const blacks = entries.get(SensorTag.black) ?? [0];
  return {
    width,
    height,
    bits: one(SensorTag.bits) ?? 14,
    highBitFirst: one(SensorTag.bitOrder) === 1,
    offset,
    length,
    black: blacks.reduce((sum, value) => sum + value, 0) / blacks.length,
    whiteBalance: entries.get(SensorTag.whiteBalance),
    lens: readLens(entries),
  };
}

/** Older cameras: bare pixels, sized by the header. */
function readBareBlock(header: DataView, length: number): SensorBlock | null {
  const size = headerTags(header).get(HeaderTag.fullSize);
  if (size === undefined) return null;
  return {
    height: header.getUint16(size),
    width: header.getUint16(size + 2),
    bits: 14,
    highBitFirst: false,
    offset: 0,
    length,
    black: 0,
    whiteBalance: undefined,
    lens: NoLens,
  };
}

const isTiff = (cfa: DataView): boolean =>
  cfa.byteLength > 8 && cfa.getUint32(0) === LittleEndianTiff;

/** Set in a layout byte when pixels sit on rows and columns. */
const StraightLayout = 8;

/**
 * What is said of the pixels in front of them, or in the header. `length` is of
 * the whole, where `cfa` is only the start of it.
 */
export const readBlock = (
  cfa: DataView,
  header: DataView,
  length = cfa.byteLength,
): SensorBlock | null =>
  isTiff(cfa) ? readTiffBlock(cfa) : readBareBlock(header, length);

/** The colors of a 2 by 2 sensor; `null` when its pixels are on a diagonal. */
export function readLayout(header: DataView, tags = headerTags(header)) {
  const at = tags.get(HeaderTag.layout);
  if (at === undefined) return DefaultLayout;
  const layout = [0, 1, 2, 3].map((i) => header.getUint8(at + i));
  return layout[1]! & StraightLayout ? layout : null;
}

/**
 * How many bytes the pixels take. `null` when there are fewer than that, as they
 * are compressed.
 */
export function plainLengthOf(block: SensorBlock): number | null {
  const count = block.width * block.height;
  const packed = packedLengthOf(count, block.bits);
  if (block.length < packed) return null;
  return block.length < count * 2 ? packed : count * 2;
}

function readPixels(
  cfa: DataView<ArrayBuffer>,
  block: SensorBlock,
  pattern: readonly number[],
): Result.Result<Uint16Array<ArrayBuffer>, SensorProblem> {
  const { width, height, bits, offset } = block;
  const count = width * height;
  const byteLength = plainLengthOf(block);
  if (byteLength === null) return readCompressed(cfa, block, pattern);
  const isPacked = block.length < count * 2;
  if (offset + byteLength > cfa.byteLength) return Result.fail("malformed");
  if (!isPacked) {
    const pixels = plainPixels(cfa, offset, count);
    return haveBits(pixels, bits)
      ? Result.succeed(pixels)
      : Result.fail("malformed");
  }
  const packed = new DataView(cfa.buffer, cfa.byteOffset + offset, byteLength);
  return Result.succeed(unpackPixels(packed, count, bits, block.highBitFirst));
}

/** Pixels that take less than their bits: both kinds that cameras offer. */
function readCompressed(
  cfa: DataView<ArrayBuffer>,
  { width, height, offset, length }: SensorBlock,
  pattern: readonly number[],
): Result.Result<Uint16Array<ArrayBuffer>, SensorProblem> {
  const start = cfa.byteOffset + offset;
  const room = Math.min(length, cfa.byteLength - offset);
  if (room <= 0) return Result.fail("malformed");
  const data = new DataView(cfa.buffer, start, room);
  const compressed = readCompressedHeader(data);
  if (!compressed) return Result.fail("compressed");
  return compressed.width === width && compressed.height === height
    ? Result.succeed(readCompressedPixels(data, compressed, pattern))
    : Result.fail("malformed");
}

/** What red, green and blue are multiplied by. */
function readBalance(
  block: SensorBlock,
  header: DataView,
  at: number | undefined,
): SensorImage["whiteBalance"] | null {
  // Green, red, blue in the sensor block; green, red, green, blue before.
  const own = block.whiteBalance ?? [];
  const [green, red, blue] =
    own[0] || at === undefined
      ? own
      : [0, 2, 6].map((offset) => header.getUint16(at + offset));
  return green && red && blue ? [red / green, 1, blue / green] : null;
}

/** Read the sensor data of a RAF. */
export function readRafSensor(
  view: RafDataView<ArrayBuffer>,
): Result.Result<SensorImage, SensorProblem> {
  const header = view.getCfaHeader();
  const cfa = view.getCfa();
  if (!header || !cfa) return Result.fail("malformed");
  try {
    return sensorOf(view, header, cfa);
  } catch (error) {
    // An offset that leads outside the file.
    if (error instanceof RangeError) return Result.fail("malformed");
    throw error;
  }
}

type Tags = ReturnType<typeof headerTags>;

/** Which color each pixel of a square of 6 measures. */
function patternIn(
  header: DataView,
  at: number | undefined,
  layout: readonly number[],
): readonly number[] {
  if (at === undefined) {
    return patternOf(layout.map((color) => LayoutColors[color & 3]!));
  }
  // Stored backwards.
  return Array.from({ length: 36 }, (_, i) => header.getUint8(at + 35 - i) & 3);
}

/** The part of the sensor that the photo is of. */
function cropOf(
  header: DataView,
  tags: Tags,
  { width, height }: { readonly width: number; readonly height: number },
): SensorImage["crop"] {
  const pair = (tag: number): [number, number] | null => {
    const at = tags.get(tag);
    return at === undefined
      ? null
      : [header.getUint16(at), header.getUint16(at + 2)];
  };
  const [y, x] = pair(HeaderTag.cropOrigin) ?? [0, 0];
  const [down, across] = pair(HeaderTag.croppedSize) ?? [height, width];
  return {
    ...{ x, y },
    width: Math.min(across, width - x),
    height: Math.min(down, height - y),
  };
}

function sensorOf(
  view: DataView,
  header: DataView,
  cfa: DataView<ArrayBuffer>,
): Result.Result<SensorImage, SensorProblem> {
  const block = readBlock(cfa, header);
  if (!block) return Result.fail("malformed");
  const tags = headerTags(header);
  const layout = readLayout(header, tags);
  if (!layout) return Result.fail("diagonal");

  const { width, height, bits, black, lens } = block;
  const pattern = patternIn(header, tags.get(HeaderTag.pattern), layout);
  const whiteBalance = readBalance(
    block,
    header,
    tags.get(HeaderTag.whiteBalance),
  );
  if (!whiteBalance) return Result.fail("malformed");
  const image = Result.map(
    readPixels(cfa, block, pattern),
    (data): SensorImage => ({
      ...{ width, height, data, pattern, black, whiteBalance },
      crop: cropOf(header, tags, block),
      white: 2 ** bits - 1,
      colorMatrix: rafToSrgb(readModel(view)),
      ...lens,
    }),
  );
  return Result.filterOrFail(
    image,
    isSensible,
    (): SensorProblem => "malformed",
  );
}
