import type { SensorImage, SensorProblem } from "../sensor/sensor";
import type { Tags } from "../tiff-directory";
import type { ArwDataView } from "./arw";
import { Result } from "effect";
import { readLosslessJpeg } from "../sensor/lossless-jpeg";
import {
  Cfa,
  haveBits,
  isSensible,
  packedLengthOf,
  patternOf,
  plainPixels,
  unpackPixels,
} from "../sensor/sensor";
import { readDirectory, textOf } from "../tiff-directory";
import { ArwTag, isLittle } from "./arw";
import { arwToSrgb } from "./arw-color";
import { usualCropOf } from "./arw-crop";
import { readHiddenTags } from "./arw-hidden";
import { readArwLens } from "./arw-lens";
import { readPackedPixels, toneCurveOf } from "./arw-packed";

type Pixels = Uint16Array<ArrayBuffer>;

/** Pixels, and what they are when the sensor got no light or all it can. */
interface Recorded {
  readonly data: Pixels;
  readonly bits: number;
}

/** What `compression` stands for. */
const Compression = {
  none: 1,
  jpeg: 6,
  jpegTiles: 7,
  packed: 32767,
} as const;

/** One value for each pixel. A smaller RAW has colors, as a JPEG does. */
const SensorPhotometric = 32803;

const Bits = 14;
/** What some older cameras store of each pixel. */
const ShortBits = 12;
/** What cameras of 14 bits add to every pixel, if they do not say. */
const UsualBlack = 512;
/** Where colors stop to be true. Some go higher, but not all by as much. */
const White = 15360;

const one = (tags: Tags, tag: number): number | undefined => tags.get(tag)?.[0];

const failed = (problem: SensorProblem) => Result.fail(problem);

/**
 * How the pixels are stored. `plain`: two bytes each. `packed`: in blocks of a
 * byte each, with a curve. `short`: 12 bits each. `tiles`: as lossless JPEGs.
 */
type Storage = "packed" | "plain" | "short" | "tiles";

interface Sides {
  readonly width: number;
  readonly height: number;
}

/** Pixels in one piece, whose length says how they are stored. */
function stripStorageOf(
  tags: Tags,
  { width, height }: Sides,
  fileLength: number,
): Result.Result<Storage, SensorProblem> {
  const offset = one(tags, ArwTag.stripOffsets);
  const length = one(tags, ArwTag.stripLengths);
  if (!offset || !length) return failed("malformed");
  if (offset + length > fileLength) return failed("malformed");
  const count = width * height;
  if (length === count * 2) return Result.succeed("plain");
  if (length === count && width % 32 === 0) return Result.succeed("packed");
  return length >= packedLengthOf(count, ShortBits)
    ? Result.succeed("short")
    : // The first cameras, before 2010.
      failed("compressed");
}

/** How the pixels of a sensor are stored, by its directory alone. */
export function storageOf(
  tags: Tags,
  sides: Sides,
  fileLength: number,
): Result.Result<Storage, SensorProblem> {
  switch (one(tags, ArwTag.compression)) {
    case Compression.none:
    case Compression.packed:
      return stripStorageOf(tags, sides, fileLength);
    case Compression.jpeg:
    case Compression.jpegTiles:
      return one(tags, ArwTag.photometric) === SensorPhotometric
        ? Result.succeed("tiles")
        : failed("compressed");
    default:
      return failed("compressed");
  }
}

function readStrip(
  view: ArwDataView<ArrayBuffer>,
  tags: Tags,
  { width, height }: Sides,
  storage: Exclude<Storage, "tiles">,
): Result.Result<Recorded, SensorProblem> {
  const offset = one(tags, ArwTag.stripOffsets) ?? 0;
  const length = one(tags, ArwTag.stripLengths) ?? 0;
  const count = width * height;
  const strip = new DataView(view.buffer, view.byteOffset + offset, length);
  switch (storage) {
    case "plain": {
      const data = plainPixels(view, offset, count);
      return haveBits(data, Bits)
        ? Result.succeed({ data, bits: Bits })
        : failed("malformed");
    }
    case "packed": {
      const curve = toneCurveOf(tags.get(ArwTag.curve) ?? []);
      const data = readPackedPixels(strip, width, height, curve);
      return Result.succeed({ data, bits: Bits });
    }
    case "short": {
      const data = unpackPixels(strip, count, ShortBits, false);
      return Result.succeed({ data, bits: ShortBits });
    }
  }
}

/** Pixels in tiles. Each value of a tile's four is one of a 2 by 2 cell. */
function readTiles(
  view: ArwDataView<ArrayBuffer>,
  tags: Tags,
  width: number,
  height: number,
): Result.Result<Recorded, SensorProblem> {
  const tileWidth = one(tags, ArwTag.tileWidth);
  const tileHeight = one(tags, ArwTag.tileHeight);
  const offsets = tags.get(ArwTag.tileOffsets) ?? [];
  const lengths = tags.get(ArwTag.tileLengths) ?? [];
  if (!tileWidth || !tileHeight) return failed("malformed");
  const across = Math.ceil(width / tileWidth);
  const down = Math.ceil(height / tileHeight);
  if (offsets.length < across * down) return failed("malformed");

  // Every pixel takes a bit at least. This is asked before there is no room.
  if (width * height > view.byteLength * 8) return failed("malformed");
  const data = new Uint16Array(width * height);
  for (let tile = 0; tile < across * down; tile++) {
    const start = view.byteOffset + offsets[tile]!;
    const jpeg = readLosslessJpeg(
      new Uint8Array(view.buffer, start, lengths[tile] ?? 0),
    );
    if (jpeg?.components !== 4) return failed("compressed");
    const isWhole =
      jpeg.width * 2 === tileWidth && jpeg.height * 2 === tileHeight;
    if (!isWhole || !haveBits(jpeg.values, Bits)) return failed("malformed");
    const left = (tile % across) * tileWidth;
    const top = Math.floor(tile / across) * tileHeight;
    const columns = Math.min(tileWidth, width - left);
    const rows = Math.min(tileHeight, height - top);
    for (let y = 0; y < rows; y++) {
      const to = (top + y) * width + left;
      const from = (y >> 1) * jpeg.width * 4 + (y & 1) * 2;
      for (let x = 0; x < columns; x++) {
        data[to + x] = jpeg.values[from + (x >> 1) * 4 + (x & 1)]!;
      }
    }
  }
  return Result.succeed({ data, bits: Bits });
}

const readPixels = (
  view: ArwDataView<ArrayBuffer>,
  tags: Tags,
  sides: Sides,
): Result.Result<Recorded, SensorProblem> =>
  Result.flatMap(storageOf(tags, sides, view.byteLength), (storage) =>
    storage === "tiles"
      ? readTiles(view, tags, sides.width, sides.height)
      : readStrip(view, tags, sides, storage),
  );

/** The first of some lists that says something. */
const firstOf = (
  lists: ReadonlyArray<readonly number[] | undefined>,
): readonly number[] | undefined =>
  lists.find((list) => list?.some((number) => number > 0));

function readBalance(all: readonly Tags[]): SensorImage["whiteBalance"] | null {
  const [red, green, , blue] =
    firstOf(all.map((tags) => tags.get(ArwTag.balance))) ?? [];
  if (red && green && blue) return [red / green, 1, blue / green];
  // Green, red, blue and green again.
  const [oldGreen, oldRed, oldBlue] =
    firstOf(all.map((tags) => tags.get(ArwTag.oldBalance))) ?? [];
  return oldGreen && oldRed && oldBlue
    ? [oldRed / oldGreen, 1, oldBlue / oldGreen]
    : null;
}

function readBlack(all: readonly Tags[], bits: number): number {
  const blacks =
    all.map((tags) => tags.get(ArwTag.black)).find(Boolean) ??
    all.map((tags) => tags.get(ArwTag.oldBlack)).find(Boolean);
  const black = blacks?.length
    ? blacks.reduce((sum, value) => sum + value, 0) / blacks.length
    : UsualBlack;
  return black / 2 ** (Bits - bits);
}

/** What is the photo: at the edges are pixels that got no light. */
function readCrop(tags: Tags, width: number, height: number) {
  const usual = usualCropOf(width, height);
  const size = tags.get(ArwTag.cropSize) ?? tags.get(ArwTag.imageSize);
  const [x = 0, y = 0] = tags.get(ArwTag.cropOrigin) ?? (size ? [] : usual);
  const [across, down] = size ?? usual.slice(2);
  const isInside = x < width && y < height;
  const [left, top] = isInside ? [x, y] : [0, 0];
  return {
    ...{ x: left, y: top },
    width: Math.min(across || width, width - left),
    height: Math.min(down || height, height - top),
  };
}

const UsualCell = [Cfa.red, Cfa.green, Cfa.green, Cfa.blue];

function readCell(tags: Tags): readonly number[] {
  const cell = tags.get(ArwTag.pattern) ?? [];
  const isCell = cell.length === 4 && cell.every((color) => color <= Cfa.blue);
  return isCell ? cell : UsualCell;
}

function sensorOf(
  view: ArwDataView<ArrayBuffer>,
): Result.Result<SensorImage, SensorProblem> {
  const main = view.getMainTags();
  const [start] = main.get(ArwTag.subDirectories) ?? [];
  if (!start) return failed("compressed");
  const directory = readDirectory(view, start, { isLittle: isLittle(view) });
  const { tags } = directory;
  const [width, height] = [one(tags, ArwTag.width), one(tags, ArwTag.height)];
  if (!width || !height) return failed("malformed");
  // Older cameras only have these numbers in the hidden part.
  const all = [tags, readHiddenTags(view, main)];
  const whiteBalance = readBalance(all);
  if (!whiteBalance) return failed("malformed");
  const pixels = readPixels(view, tags, { width, height });
  const image = Result.map(pixels, ({ data, bits }): SensorImage => {
    return {
      ...{ width, height, data },
      crop: readCrop(tags, width, height),
      pattern: patternOf(readCell(tags)),
      black: readBlack(all, bits),
      white: White / 2 ** (Bits - bits),
      whiteBalance,
      colorMatrix: arwToSrgb(textOf(main, ArwTag.model)),
      ...readArwLens(directory),
    };
  });
  return Result.filterOrFail(
    image,
    isSensible,
    (): SensorProblem => "malformed",
  );
}

/** Read the sensor data of an ARW. */
export function readArwSensor(
  view: ArwDataView<ArrayBuffer>,
): Result.Result<SensorImage, SensorProblem> {
  try {
    return sensorOf(view);
  } catch (error) {
    // An offset that leads outside the file.
    if (error instanceof RangeError) return failed("malformed");
    throw error;
  }
}
