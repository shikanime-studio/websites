import { BitReader } from "./bit-reader";

/**
 * Reads lossless JPEG (ITU T.81, process 14), which cameras pack sensor data
 * with: each value is written as how far it is from the one to its left.
 */

export interface LosslessJpeg {
  readonly width: number;
  readonly height: number;
  /** Values of each pixel. */
  readonly components: number;
  /** The values of a pixel stand together, row by row. */
  readonly values: Uint16Array;
}

const Marker = {
  start: 0xffd8,
  frame: 0xffc3,
  codes: 0xffc4,
  scan: 0xffda,
} as const;

const LongestCode = 16;

/**
 * By the next 16 bits: how many of them are the code, times 32, and how many
 * bits the difference takes, which is up to 16.
 */
type Codes = Uint16Array;
const SizeUnit = 32;

/** How many codes there are of each length, then what they stand for. */
function codesFrom(table: Uint8Array): Codes {
  const codes = new Uint16Array(2 ** LongestCode);
  let from = 0;
  let at = LongestCode;
  for (let length = 1; length <= LongestCode; length++) {
    for (let i = 0; i < table[length - 1]!; i++) {
      const to = from + 2 ** (LongestCode - length);
      codes.fill(length * SizeUnit + (table[at]! & (SizeUnit - 1)), from, to);
      from = to;
      at += 1;
    }
  }
  return codes;
}

/** The bits of a scan without the zero that follows each full byte. */
function scanBytes(data: Uint8Array, start: number): Uint8Array {
  const bytes = new Uint8Array(data.length - start);
  let length = 0;
  for (let i = start; i < data.length; i++) {
    const byte = data[i]!;
    bytes[length++] = byte;
    if (byte === 0xff) {
      // Anything else after it is a marker, where the scan ends.
      if (data[i + 1] !== 0) return bytes.subarray(0, length - 1);
      i += 1;
    }
  }
  return bytes.subarray(0, length);
}

/** What is left to add to the value before, from a code and bits after it. */
function readDifference(bits: BitReader, codes: Codes): number {
  const entry = codes[bits.peek(LongestCode)]!;
  if (entry === 0) throw new RangeError("This is no code of the file");
  bits.skip(entry >> 5);
  const size = entry & (SizeUnit - 1);
  if (size === 0) return 0;
  // Half of the range: it has no bits of its own.
  if (size === 16) return 1 << 15;
  const value = bits.take(size);
  return value < 1 << (size - 1) ? value - (1 << size) + 1 : value;
}

interface Frame {
  readonly bits: number;
  readonly height: number;
  readonly width: number;
  /** The id of each value of a pixel, in their order. */
  readonly ids: readonly number[];
}

interface Scan {
  readonly tables: readonly number[];
  readonly predictor: number;
  readonly shift: number;
  readonly dataAt: number;
}

interface Parts {
  readonly frame: Frame;
  readonly scan: Scan;
  readonly codes: ReadonlyMap<number, Codes>;
}

function readFrame(view: DataView, at: number): Frame {
  const components = view.getUint8(at + 5);
  return {
    bits: view.getUint8(at),
    height: view.getUint16(at + 1),
    width: view.getUint16(at + 3),
    ids: Array.from({ length: components }, (_, i) =>
      view.getUint8(at + 6 + i * 3),
    ),
  };
}

function readScan(view: DataView, at: number, end: number): Scan {
  const components = view.getUint8(at);
  const last = at + 1 + components * 2;
  return {
    tables: Array.from(
      { length: components },
      (_, i) => view.getUint8(at + 2 + i * 2) >> 4,
    ),
    predictor: view.getUint8(last),
    shift: view.getUint8(last + 2) & 15,
    dataAt: end,
  };
}

/** One segment can hold several tables. */
function addCodes(
  codes: Map<number, Codes>,
  data: Uint8Array,
  start: number,
  end: number,
): void {
  let at = start;
  while (at + 1 + LongestCode <= end) {
    const table = data.subarray(at + 1, end);
    codes.set(data[at]! & 15, codesFrom(table));
    const count = table.subarray(0, LongestCode).reduce((a, b) => a + b, 0);
    at += 1 + LongestCode + count;
  }
}

/** `null` when it is no lossless JPEG. */
function readParts(data: Uint8Array): Parts | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint16(0) !== Marker.start) return null;
  const codes = new Map<number, Codes>();
  let frame: Frame | null = null;
  let at = 2;
  for (;;) {
    const marker = view.getUint16(at);
    const start = at + 4;
    const end = at + 2 + view.getUint16(at + 2);
    if (marker === Marker.frame) frame = readFrame(view, start);
    if (marker === Marker.codes) addCodes(codes, data, start, end);
    if (marker === Marker.scan) {
      return frame && { frame, codes, scan: readScan(view, start, end) };
    }
    at = end;
  }
}

/** The value to the left; at the start of a row, the one above. */
const FromLeft = 1;

/**
 * `null` when it is no lossless JPEG, or one that guesses in a way that cameras
 * do not use. Throws a `RangeError` for a damaged one.
 */
export function readLosslessJpeg(data: Uint8Array): LosslessJpeg | null {
  const parts = readParts(data);
  if (parts?.scan.predictor !== FromLeft) return null;
  const { frame, scan } = parts;
  const { width, height } = frame;
  const components = frame.ids.length;
  const codes = scan.tables.map((table) => parts.codes.get(table));
  const known = codes.filter((table) => table !== undefined);
  if (known.length !== components) return null;

  const bits = new BitReader(scanBytes(data, scan.dataAt));
  const count = width * height * components;
  // Every value takes a bit at least. This is asked before there is no room.
  if (count > data.length * 8) throw new RangeError("Too large for its data");
  const values = new Uint16Array(count);
  const stride = width * components;
  const middle = 1 << (frame.bits - scan.shift - 1);
  for (let row = 0; row < height; row++) {
    const start = row * stride;
    for (let i = 0; i < stride; i++) {
      const at = start + i;
      let before = middle;
      if (i >= components) before = values[at - components]!;
      else if (row > 0) before = values[at - stride]!;
      values[at] = before + readDifference(bits, known[i % components]!);
    }
  }
  bits.finish();
  if (scan.shift > 0) {
    for (let i = 0; i < values.length; i++) values[i]! <<= scan.shift;
  }
  return { width, height, components, values };
}
