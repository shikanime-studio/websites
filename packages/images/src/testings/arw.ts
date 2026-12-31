import { ArwTag } from "../codec/arw/arw";
import { withNoise } from "../codec/arw/arw-hidden";
import { BlockPixels } from "../codec/arw/arw-packed";
import { MakeTagId } from "../codec/exif/exif";
import { buildLosslessJpeg } from "./lossless-jpeg";

/** Builds small ARW files, laid out like those of cameras. */

/** How the pixels are stored, by the names on the camera's menu. */
export type ArwStorage =
  | "uncompressed"
  /** The same with 12 bits, as some older cameras do. */
  | "short"
  /** `data` has the values of 11 bits that go into the file. */
  | "compressed"
  | "lossless";

export interface ArwFixture {
  readonly model?: string;
  /** Even, and a multiple of 32 when `compressed`. */
  readonly width: number;
  readonly height: number;
  readonly data: Uint16Array;
  readonly storage: ArwStorage;
  /** Pixels at a side of a tile, in cells of 2 by 2. */
  readonly tileSize?: number;
  readonly crop?: { x: number; y: number; width: number; height: number };
  readonly black?: number;
  /** Red, green, green, blue. */
  readonly whiteBalance?: readonly [number, number, number, number];
  /** Black and white balance are in the hidden part, whose key this is. */
  readonly hiddenKey?: number;
  readonly curve?: readonly [number, number, number, number];
  readonly lens?: ReadonlyArray<readonly [number, readonly number[]]>;
  readonly orientation?: number;
  /** The JPEGs in the file, the one of its first directory first. */
  readonly jpegs?: readonly Uint8Array[];
}

const Type = { byte: 1, ascii: 2, short: 3, long: 4, signedShort: 8 } as const;
type Entry = readonly [
  tag: number,
  type: (typeof Type)[keyof typeof Type],
  values: readonly number[],
];
const Widths = { 1: 1, 2: 1, 3: 2, 4: 4, 8: 2 } as const;

const sizeOf = (entries: readonly Entry[]): number =>
  entries.reduce(
    (sum, [, type, values]) => sum + 12 + values.length * Widths[type] + 4,
    6,
  );

/** A directory that is put at `start`, with its longer values behind it. */
function directory(
  entries: readonly Entry[],
  start: number,
  next = 0,
): Uint8Array {
  const bytes = new Uint8Array(sizeOf(entries));
  const view = new DataView(bytes.buffer);
  view.setUint16(0, entries.length, true);
  let rest = 2 + entries.length * 12;
  view.setUint32(rest, next, true);
  rest += 4;
  [...entries]
    .sort(([a], [b]) => a - b)
    .forEach(([tag, type, values], i) => {
      const at = 2 + i * 12;
      const width = Widths[type];
      view.setUint16(at, tag, true);
      view.setUint16(at + 2, type, true);
      view.setUint32(at + 4, values.length, true);
      let to = at + 8;
      if (values.length * width > 4) {
        view.setUint32(to, start + rest, true);
        to = rest;
        rest += (values.length * width + 3) & ~3;
      }
      values.forEach((value, n) => {
        if (width === 1) view.setUint8(to + n, value);
        else if (width === 2) view.setUint16(to + n * 2, value, true);
        else view.setUint32(to + n * 4, value, true);
      });
    });
  return bytes;
}

const bytesOf = (value: number) =>
  [0, 8, 16, 24].map((n) => (value >> n) & 0xff);
const textOf = (text: string) => [...new TextEncoder().encode(text), 0];

/** Sixteen values of 11 bits in as many bytes. */
export function packBlock(values: readonly number[]): Uint8Array {
  const [high, low] = [Math.max(...values), Math.min(...values)];
  const highAt = values.indexOf(high);
  const lowAt = values.findIndex((value, i) => value === low && i !== highAt);
  let shift = 0;
  while (shift < 4 && 0x80 << shift <= high - low) shift += 1;
  let bits =
    BigInt(high) |
    (BigInt(low) << 11n) |
    (BigInt(highAt) << 22n) |
    (BigInt(lowAt) << 26n);
  let at = 30n;
  values.forEach((value, i) => {
    if (i === highAt || i === lowAt) return;
    bits |= BigInt((value - low) >> shift) << at;
    at += 7n;
  });
  return Uint8Array.from({ length: BlockPixels }, (_, i) =>
    Number((bits >> BigInt(i * 8)) & 0xffn),
  );
}

function packRows({ data, width, height }: ArwFixture): Uint8Array {
  const bytes = new Uint8Array(width * height);
  for (let at = 0; at < bytes.length; at += BlockPixels) {
    const start = at - (at % (BlockPixels * 2)) + ((at / BlockPixels) % 2);
    const values = Array.from(
      { length: BlockPixels },
      (_, i) => data[start + i * 2]!,
    );
    bytes.set(packBlock(values), at);
  }
  return bytes;
}

function packShort(data: Uint16Array): Uint8Array {
  const bytes = new Uint8Array(Math.ceil((data.length * 3) / 8) * 4);
  data.forEach((value, i) => {
    const at = Math.floor((i * 3) / 2);
    if (i % 2 === 0) {
      bytes[at] = value & 0xff;
      bytes[at + 1]! |= value >> 8;
    } else {
      bytes[at]! |= (value & 15) << 4;
      bytes[at + 1] = value >> 4;
    }
  });
  return bytes;
}

function plain(data: Uint16Array): Uint8Array {
  const view = new DataView(new ArrayBuffer(data.length * 2));
  data.forEach((value, i) => view.setUint16(i * 2, value, true));
  return new Uint8Array(view.buffer);
}

/** Tiles past the right and the bottom edge are as large as the others. */
function tilesOf(
  { data, width, height }: ArwFixture,
  size: number,
): Uint8Array[] {
  const across = Math.ceil(width / size);
  const down = Math.ceil(height / size);
  return Array.from({ length: across * down }, (_, tile) => {
    const left = (tile % across) * size;
    const top = Math.floor(tile / across) * size;
    const cells = size / 2;
    const values = Uint16Array.from({ length: size * size }, (_, i) => {
      const cell = i >> 2;
      const x = left + (cell % cells) * 2 + (i & 1);
      const y = top + Math.floor(cell / cells) * 2 + ((i >> 1) & 1);
      return x < width && y < height ? data[y * width + x]! : 0;
    });
    const jpeg = { width: cells, height: cells, components: 4, values };
    return buildLosslessJpeg(jpeg, 14);
  });
}

const Compressions = {
  uncompressed: 1,
  short: 32767,
  compressed: 32767,
  lossless: 7,
} as const;

const ValuesPerPixel = 0x0115;
const HeadLength = 8;

export function buildArw(fixture: ArwFixture): Uint8Array<ArrayBuffer> {
  const { width, height, storage, crop, jpegs = [], hiddenKey } = fixture;
  const { tileSize = 16, black = 512 } = fixture;
  const { whiteBalance = [2048, 1024, 1024, 2048] } = fixture;
  const pieces = {
    uncompressed: () => [plain(fixture.data)],
    short: () => [packShort(fixture.data)],
    compressed: () => [packRows(fixture)],
    lossless: () => tilesOf(fixture, tileSize),
  }[storage]();
  const lengths = pieces.map((piece) => piece.length);

  const levels: Entry[] = [
    [ArwTag.black, Type.short, [black, black, black, black]],
    [ArwTag.balance, Type.signedShort, whiteBalance],
  ];
  const sensor = (offsets: readonly number[]): Entry[] => [
    [ArwTag.width, Type.long, [width]],
    [ArwTag.height, Type.long, [height]],
    [ArwTag.bits, Type.short, [storage === "short" ? 12 : 14]],
    [ArwTag.compression, Type.short, [Compressions[storage]]],
    [ArwTag.photometric, Type.short, [32803]],
    [ValuesPerPixel, Type.short, [1]],
    ...(storage === "lossless"
      ? ([
          [ArwTag.tileWidth, Type.long, [tileSize]],
          [ArwTag.tileHeight, Type.long, [tileSize]],
          [ArwTag.tileOffsets, Type.long, offsets],
          [ArwTag.tileLengths, Type.long, lengths],
        ] as const)
      : ([
          [ArwTag.stripOffsets, Type.long, offsets],
          [ArwTag.stripLengths, Type.long, lengths],
        ] as const)),
    [ArwTag.curve, Type.short, fixture.curve ?? [8000, 10400, 12900, 14100]],
    [ArwTag.pattern, Type.byte, [0, 1, 1, 2]],
    ...(hiddenKey === undefined ? levels : []),
    ...(crop
      ? ([
          [ArwTag.cropOrigin, Type.long, [crop.x, crop.y]],
          [ArwTag.cropSize, Type.long, [crop.width, crop.height]],
        ] as const)
      : []),
    ...(fixture.lens ?? []).map(([tag, numbers]): Entry => [
      tag,
      Type.signedShort,
      numbers,
    ]),
  ];
  const isHidden = hiddenKey !== undefined;
  const secret = (offset: number): Entry[] => [
    [ArwTag.hiddenOffset, Type.long, [offset]],
    [ArwTag.hiddenLength, Type.long, [sizeOf(levels)]],
    [ArwTag.hiddenKey, Type.long, [hiddenKey ?? 0]],
  ];
  const main = (sensorAt: number, secretAt: number, jpegAt = 0): Entry[] => [
    [MakeTagId, Type.ascii, textOf("SONY")],
    [ArwTag.model, Type.ascii, textOf(fixture.model ?? "ILCE-7M4")],
    [ArwTag.orientation, Type.short, [fixture.orientation ?? 1]],
    [ArwTag.subDirectories, Type.long, [sensorAt]],
    ...(jpegs[0]
      ? ([
          [ArwTag.jpegOffset, Type.long, [jpegAt]],
          [ArwTag.jpegLength, Type.long, [jpegs[0].length]],
        ] as const)
      : []),
    ...(isHidden
      ? ([[ArwTag.private, Type.byte, bytesOf(secretAt)]] as const)
      : []),
  ];
  const jpegEntries = (at: number, length: number): Entry[] => [
    [ArwTag.jpegOffset, Type.long, [at]],
    [ArwTag.jpegLength, Type.long, [length]],
  ];

  // Everything one after the other: directories first, then what they lead to.
  let end = HeadLength;
  const place = (size: number): number => {
    const at = end;
    end += (size + 3) & ~3;
    return at;
  };
  const mainAt = place(sizeOf(main(0, 0)));
  const others = jpegs
    .slice(1)
    .map((jpeg) => ({ jpeg, at: place(sizeOf(jpegEntries(0, 0))) }));
  const sensorAt = place(sizeOf(sensor(lengths)));
  const secretAt = isHidden ? place(sizeOf(secret(0))) : 0;
  const hiddenAt = isHidden ? place(sizeOf(levels)) : 0;
  const jpegPlaces = jpegs.map((jpeg) => place(jpeg.length));
  const offsets = lengths.map(place);

  const bytes = new Uint8Array(end);
  bytes.set([0x49, 0x49, 42, 0, HeadLength]);
  bytes.set(
    directory(
      main(sensorAt, secretAt, jpegPlaces[0]),
      mainAt,
      others[0]?.at ?? 0,
    ),
    mainAt,
  );
  others.forEach(({ jpeg, at }, i) => {
    const entries = jpegEntries(jpegPlaces[i + 1]!, jpeg.length);
    bytes.set(directory(entries, at, others[i + 1]?.at ?? 0), at);
  });
  bytes.set(directory(sensor(offsets), sensorAt), sensorAt);
  if (isHidden) {
    bytes.set(directory(secret(hiddenAt), secretAt), secretAt);
    const hidden = directory(levels, hiddenAt);
    bytes.set(withNoise(hidden, hiddenKey), hiddenAt);
  }
  jpegs.forEach((jpeg, i) => bytes.set(jpeg, jpegPlaces[i]!));
  pieces.forEach((piece, i) => bytes.set(piece, offsets[i]!));
  return bytes;
}
