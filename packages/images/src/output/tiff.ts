import type { Stream } from "effect";
import type { ExifTagEntry } from "../codec/exif/exif";
import type { Entry } from "../codec/exif/exif-write";
import type { Bytes } from "./bytes";
import type { Channels } from "./pixels";
import { Effect, Stream as Streams } from "effect";
import {
  AsciiExifType,
  ExifOffsetTagId,
  LongExifType,
  ShortExifType,
} from "../codec/exif/exif";
import { layOut, splitTags } from "../codec/exif/exif-write";
import { TooManyPixels } from "../errors";
import { concat, deflate, latin, u16, u32 } from "./bytes";

/**
 * Photos as TIFF, packed without loss: whole numbers of 8 or 16 bits, or
 * fractions of 32, which have room above white.
 */

const ByteType = 1;
const UndefinedType = 7;
/** In bytes, for the header. */
const Header = 8;
const Zip = 8;

const Tag = {
  ...{ width: 256, height: 257, depth: 258, compression: 259, colors: 262 },
  ...{ places: 273, channels: 277, rowsEach: 278, sizes: 279, planes: 284 },
  ...{ predictor: 317, opacity: 338, numbers: 339, profile: 34675 },
  ...{ software: 305, notes: 700, layers: 37724 },
} as const;

const shorts = (tagId: number, ...values: readonly number[]): Entry => ({
  ...{ tagId, type: ShortExifType },
  ...{ bytes: u16(...values), count: values.length },
});
const longs = (tagId: number, ...values: readonly number[]): Entry => ({
  ...{ tagId, type: LongExifType },
  ...{ bytes: u32(...values), count: values.length },
});

/** Each number as its difference from that of the pixel before (predictor 2). */
export function subtractLeft(
  bytes: Uint8Array,
  rowBytes: number,
  channels: number,
  size: 1 | 2,
): Bytes {
  const differences = new Uint8Array(bytes);
  const step = channels * size;
  for (let row = 0; row < bytes.length; row += rowBytes) {
    for (let at = row + step; at < row + rowBytes; at += size) {
      if (size === 1) {
        differences[at] = bytes[at]! - bytes[at - step]!;
        continue;
      }
      const value = (bytes[at]! << 8) | bytes[at + 1]!;
      const left = (bytes[at - step]! << 8) | bytes[at - step + 1]!;
      differences[at] = (value - left) >> 8;
      differences[at + 1] = value - left;
    }
  }
  return differences;
}

/**
 * All highest bytes of a row, then all second ones and so on, each as its
 * difference from the one a pixel before (predictor 3). Fractions that are close
 * have the same first bytes.
 */
export function subtractFractions(
  bytes: Uint8Array,
  rowBytes: number,
  channels: Channels,
): Bytes {
  const differences = new Uint8Array(bytes.length);
  const count = rowBytes / 4;
  for (let row = 0; row < bytes.length; row += rowBytes) {
    for (let i = 0; i < count; i++) {
      for (let place = 0; place < 4; place++) {
        differences[row + place * count + i] = bytes[row + i * 4 + place]!;
      }
    }
    for (let at = row + rowBytes - 1; at >= row + channels; at--) {
      differences[at]! -= differences[at - channels]!;
    }
  }
  return differences;
}

export interface TiffPicture<E> {
  readonly width: number;
  readonly height: number;
  readonly depth: 8 | 16 | 32;
  readonly channels: Channels;
  /** As many rows at a time each time, but for the last. */
  readonly rows: Stream.Stream<Bytes, E>;
  readonly profile: Bytes;
  readonly tags: readonly ExifTagEntry[];
  /** What `encodeLayers` made, for programs that know layers. */
  readonly layers?: Blob | undefined;
  /** A packet of XMP. It comes last, where it can grow. */
  readonly notes?: Bytes | undefined;
}

/** Places in a file are numbers of 32 bits. */
const MostBytes = 2 ** 32 - 1;

/** The rows of a picture, packed, with how many are in each strip. */
const stripsOf = Effect.fnUntraced(function* <E>({
  width,
  height,
  depth,
  channels,
  rows,
}: TiffPicture<E>) {
  const rowBytes = (width * channels * depth) / 8;
  let rowsEach = height;
  const strips = yield* rows.pipe(
    Streams.mapEffect((bytes, index) => {
      if (index === 0) rowsEach = bytes.length / rowBytes;
      const differences =
        depth === 32
          ? subtractFractions(bytes, rowBytes, channels)
          : subtractLeft(bytes, rowBytes, channels, depth === 8 ? 1 : 2);
      return Effect.promise(() => deflate(differences));
    }),
    Streams.runCollect,
  );
  return { rowsEach, strips };
});

/** Where each of these is in the file, one behind the other, and the end. */
function placesFrom(start: number, parts: readonly Uint8Array[]) {
  let end = start;
  const places = parts.map(({ length }) => {
    const at = end;
    end += length;
    return at;
  });
  return { places, end };
}

const even = (size: number): number => size + (size % 2);

/** What says how the colors are to be read. */
const colorEntries = ({
  depth,
  channels,
  profile,
}: Pick<
  TiffPicture<never>,
  "depth" | "channels" | "profile"
>): readonly Entry[] => {
  const each = Array.from({ length: channels }, () => depth);
  return [
    shorts(Tag.depth, ...each),
    // Red, green and blue.
    shorts(Tag.colors, 2),
    shorts(Tag.channels, channels),
    shorts(Tag.predictor, depth === 32 ? 3 : 2),
    shorts(Tag.numbers, ...each.map(() => (depth === 32 ? 3 : 1))),
    {
      ...{ tagId: Tag.profile, type: UndefinedType },
      ...{ bytes: profile, count: profile.length },
    },
    // The colors are not made darker where the photo can be seen through.
    ...(channels === 4 ? [shorts(Tag.opacity, 2)] : []),
  ];
};

/** What goes with the picture: who made it, notes, and its layers. */
const extraEntries = (
  { layers, notes }: Pick<TiffPicture<never>, "layers" | "notes">,
  { layersAt, notesAt }: { layersAt: number; notesAt: number },
): readonly Entry[] => {
  const software = latin("Fade\0");
  return [
    {
      ...{ tagId: Tag.software, type: AsciiExifType },
      ...{ bytes: software, count: software.length },
    },
    ...(notes
      ? [
          {
            ...{ tagId: Tag.notes, type: ByteType, at: notesAt },
            ...{ bytes: new Uint8Array(), count: notes.length },
          },
        ]
      : []),
    ...(layers
      ? [
          {
            ...{ tagId: Tag.layers, type: UndefinedType, at: layersAt },
            ...{ bytes: new Uint8Array(), count: layers.size },
          },
        ]
      : []),
  ];
};

/** The directory at `at`, and the one with the details of the photo behind. */
function directoriesAt(
  at: number,
  entries: readonly Entry[],
  details: readonly Entry[],
): Bytes {
  if (details.length === 0) return concat(layOut(entries, at));
  const linkTo = (place: number) => [...entries, longs(ExifOffsetTagId, place)];
  const exifAt = at + layOut(linkTo(0), at).length;
  return concat(layOut(linkTo(exifAt), at), layOut(details, exifAt));
}

export const encodeTiff = Effect.fnUntraced(function* <E>(
  picture: TiffPicture<E>,
): Effect.fn.Return<Blob, E | TooManyPixels> {
  const { width, height, tags, layers, notes } = picture;
  const { rowsEach, strips } = yield* stripsOf(picture);
  const padded = strips.map((strip) =>
    concat(strip, new Uint8Array(strip.length % 2)),
  );
  const { places, end: layersAt } = placesFrom(Header, padded);
  const directoryAt = layersAt + (layers ? even(layers.size) : 0);
  const { main, details } = splitTags(tags);
  const entriesWith = (notesAt: number): readonly Entry[] => [
    ...main,
    longs(Tag.width, width),
    longs(Tag.height, height),
    shorts(Tag.compression, Zip),
    longs(Tag.places, ...places),
    longs(Tag.rowsEach, rowsEach),
    longs(Tag.sizes, ...strips.map(({ length }) => length)),
    shorts(Tag.planes, 1),
    ...colorEntries(picture),
    ...extraEntries(picture, { layersAt, notesAt }),
  ];
  const directoriesWith = (notesAt: number) =>
    directoriesAt(directoryAt, entriesWith(notesAt), details);
  // Where the notes are changes no length.
  const notesAt = directoryAt + directoriesWith(0).length;
  if (notesAt + (notes?.length ?? 0) > MostBytes) {
    return yield* new TooManyPixels();
  }
  return new Blob(
    [
      concat(latin("MM"), u16(42), u32(directoryAt)),
      ...padded,
      ...(layers ? [layers, new Uint8Array(layers.size % 2)] : []),
      directoriesWith(notesAt),
      ...(notes ? [notes] : []),
    ],
    { type: "image/tiff" },
  );
});
