import type { EncodeFailed } from "@shikanime-studio/encoders/errors";
import type { Scope } from "effect";
import type { SaidDetails } from "../codec/details/details";
import type { ExifTagEntry } from "../codec/exif/exif";
import type { ImageSource } from "../codec/source";
import type { Look, Pixels } from "../engine/passes/deliver";
import type { OutOfGpuMemory, TooManyPixels } from "../errors";
import type { ColorCodes } from "./avif-notes";
import type { Bytes } from "./bytes";
import type { Drawing } from "./drawing";
import type { ExportFormat, SettledOptions } from "./formats";
import type { Channels } from "./pixels";
import { Effect, Stream } from "effect";
import {
  DescriptionTagId,
  resolutionTags,
  rightsTags,
} from "../codec/exif/exif-write";
import { PictureEncoder } from "../encoder/picture-encoder";
import { WhiteNits } from "../engine/passes/deliver";
import { DrawFailed, messageOf } from "../errors";
import { withAvifNotes } from "./avif-notes";
import { colorSpaces } from "./color-space";
import { detailsFor, exifWith, packetWith, tagsWith } from "./export-details";
import { withGainMap } from "./gain-map";
import { iccProfile } from "./icc";
import {
  exifSegment,
  fitsXmp,
  profileSegment,
  withSegments,
  xmpSegment,
} from "./jpeg";
import { withJxlPacket } from "./jxl-notes";
import { encodeLayers } from "./photoshop";
import { pickChannels, toBytes, toDepth, toFileBytes } from "./pixels";
import { encodePng } from "./png";
import { encodeTiff } from "./tiff";
import { withWebpNotes } from "./webp-notes";

/** What of the camera's data goes in the file, and what the file adds. */
export function notesOf(
  tags: readonly ExifTagEntry[],
  { notes, resolution }: Pick<SettledOptions, "notes" | "resolution">,
): ExifTagEntry[] {
  const added = resolutionTags(resolution);
  // That of the original says nothing about the new file.
  const replaced = new Set([
    ...added.map(({ tagId }) => tagId),
    // Cameras put their own name there.
    DescriptionTagId,
  ]);
  const kept = tags.filter(
    ({ tagId }) =>
      ((notes === "all" || notes === "place") && !replaced.has(tagId)) ||
      (notes === "rights" && rightsTags.has(tagId)),
  );
  return [...kept, ...added];
}

/** What a file is made of besides the pixels. */
export interface Taken {
  readonly tags: readonly ExifTagEntry[];
  /** Whether one can see through some of it. */
  readonly hasOpacity: boolean;
  /** For a file with layers, from the lowest. */
  readonly layers?: readonly TakenLayer[] | undefined;
  /** A packet of XMP. Without one, a file has one for its details. */
  readonly packet?: Uint8Array | undefined;
  /**
   * What someone says of the photo, in the place of what its tags do. Without
   * them, the tags are all there is.
   */
  readonly details?: SaidDetails | undefined;
}

export interface TakenLayer {
  readonly name: string;
  /** From 0 to 1. */
  readonly opacity: number;
  readonly draw: Effect.Effect<
    { readonly picture: Drawing; readonly mask: Drawing | null },
    Failure,
    Scope.Scope
  >;
}

const exifOf = ({ tags, details = {} }: Taken) => exifWith(tags, details);

/** As much of what is known of a photo as its file is to say. */
const toSay = (taken: Taken, options: SettledOptions): Taken => {
  const tags = notesOf(taken.tags, options);
  if (!taken.details) return { ...taken, tags };
  const details = detailsFor(taken.details, options.notes);
  return {
    ...{ ...taken, details, tags: tagsWith(tags, details) },
    packet: taken.packet ?? packetWith(details),
  };
};

const opaque = /jpeg|raf/;

/** A camera never writes a photo that one can see through, and a JPEG can't be. */
export const canHaveOpacity = ({
  mimeType,
}: Pick<ImageSource, "mimeType">): boolean =>
  mimeType === undefined || !opaque.test(mimeType);

type Failure = DrawFailed | OutOfGpuMemory | TooManyPixels;
type Encode = (
  drawing: Drawing,
  options: SettledOptions,
  taken: Taken,
) => Effect.Effect<Blob, Failure>;

const failed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

/** Of an encoder, only that there are too many pixels is worth telling apart. */
const refused = (cause: EncodeFailed | TooManyPixels) =>
  cause._tag === "TooManyPixels" ? cause : failed(cause);

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: failed });

/** Its curve in ITU-T H.273: that of sRGB, or light as it is in nature. */
const CurveCodes = { standard: 13, high: 16 } as const;

const codesOf = ({ space, range }: SettledOptions): ColorCodes | null => {
  const { code } = colorSpaces[space];
  return code === undefined ? null : [code, CurveCodes[range]];
};

const sharpnessOf = { none: 0, low: 0.3, standard: 0.6, high: 1 } as const;

const lookOf = (
  { space, range, headroom, sharpening }: SettledOptions,
  high: Look["encoding"],
): Look => ({
  ...{ space, headroom, sharpness: sharpnessOf[sharpening] },
  encoding: range === "high" ? high : "standard",
});

const channelsOf = ({ hasOpacity }: Taken): Channels => (hasOpacity ? 4 : 3);

/** All of a drawing, for encoders that need it at once. */
const collect = Effect.fnUntraced(function* <
  A extends Uint8Array | Uint16Array,
>(
  { width, height }: Pick<Drawing, "width" | "height">,
  channels: Channels,
  pixels: Stream.Stream<Pixels, Failure>,
  make: (length: number) => A,
  map: (value: number) => number,
): Effect.fn.Return<A, Failure> {
  const all = make(width * height * channels);
  let to = 0;
  yield* pixels.pipe(
    Stream.runForEach((part) =>
      Effect.sync(() => {
        for (let i = 0; i < part.length; i++) {
          if (channels === 4 || i % 4 !== 3) all[to++] = map(part[i]!);
        }
      }),
    ),
  );
  return all;
});

const words = (length: number) => new Uint16Array(length);

/** Pixels through the encoder of the browser, which has 8 bits for a color. */
const throughCanvas = Effect.fnUntraced(function* (
  { read }: Drawing,
  look: Look,
  size: Pick<Drawing, "width" | "height">,
  options: { readonly type: ExportFormat; readonly quality: number },
): Effect.fn.Return<Blob, Failure> {
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d");
  if (!context) return yield* failed("This browser cannot draw a photo");
  let top = 0;
  yield* read(look, size).pipe(
    Stream.runForEach((pixels) =>
      Effect.try({
        try: () => {
          const bytes =
            pixels instanceof Uint16Array
              ? new Uint8ClampedArray(toBytes(pixels).buffer)
              : Uint8ClampedArray.from(pixels, (value) => value * 0xff);
          const rows = new ImageData(bytes, size.width);
          context.putImageData(rows, 0, top);
          top += rows.height;
        },
        catch: failed,
      }),
    ),
  );
  const file = yield* attempt(() => canvas.convertToBlob(options));
  // A browser that cannot write a format makes a PNG instead.
  if (file.type !== options.type) {
    return yield* failed(`This browser cannot write ${options.type}`);
  }
  return file;
});

const bytesOf = (file: Blob): Effect.Effect<Bytes, DrawFailed> =>
  Effect.map(
    attempt(() => file.arrayBuffer()),
    (it) => new Uint8Array(it),
  );

/** The map is half as large: how bright a place is changes slowly. */
const mapSize = ({ width, height }: Drawing) => ({
  width: Math.ceil(width / 2),
  height: Math.ceil(height / 2),
});

const jpeg: Encode = Effect.fnUntraced(function* (drawing, options, taken) {
  const { packet, details = {} } = taken;
  const { quality, space, range, headroom } = options;
  const encoded = { type: "image/jpeg", quality } as const;
  const look: Look = { ...lookOf(options, "gain"), encoding: "standard" };
  const photo = yield* Effect.flatMap(
    throughCanvas(drawing, look, drawing, encoded),
    bytesOf,
  );
  const segments = [
    exifSegment(exifOf(taken)),
    profileSegment(iccProfile(colorSpaces[space])),
  ];
  if (range === "standard") {
    const note = packet && fitsXmp(packet) ? xmpSegment(packet) : null;
    return new Blob([withSegments(photo, [...segments, note])], {
      type: encoded.type,
    });
  }
  const map = yield* Effect.flatMap(
    throughCanvas(
      drawing,
      { ...look, encoding: "gain" },
      mapSize(drawing),
      encoded,
    ),
    bytesOf,
  );
  const describe = (note: Bytes) => packetWith(details, note) ?? note;
  return new Blob([withGainMap({ photo, map, headroom, segments, describe })], {
    type: encoded.type,
  });
});

const webp: Encode = Effect.fnUntraced(function* (drawing, options, taken) {
  const look = lookOf(options, "pq");
  const { width, height } = drawing;
  const file = yield* Effect.flatMap(
    throughCanvas(drawing, look, drawing, options),
    bytesOf,
  );
  const picture = { width, height, hasOpacity: taken.hasOpacity };
  const notes = { exif: exifOf(taken), packet: taken.packet };
  return yield* Effect.try({
    try: () =>
      new Blob([withWebpNotes(file, picture, notes)], { type: options.type }),
    catch: failed,
  });
});

/** Rows as they are in a file, a few at a time. */
const fileRows = (
  { read }: Drawing,
  look: Look,
  channels: Channels,
  { depth }: SettledOptions,
): Stream.Stream<Bytes, Failure> =>
  Stream.map(read(look), (pixels) =>
    toFileBytes(pickChannels(pixels, channels), depth),
  );

const png: Encode = (drawing, options, taken) => {
  const { width, height } = drawing;
  const { depth, space, range, resolution } = options;
  const channels = channelsOf(taken);
  return encodePng({
    ...{ width, height, channels, depth: depth === 8 ? 8 : 16 },
    rows: fileRows(drawing, lookOf(options, "pq"), channels, options),
    codes: codesOf(options),
    // A profile has no curve for light as it is in nature.
    profile:
      range === "high"
        ? null
        : {
            name: colorSpaces[space].name,
            bytes: iccProfile(colorSpaces[space]),
          },
    exif: exifOf(taken),
    packet: taken.packet,
    resolution,
  });
};

const tiff: Encode = Effect.fnUntraced(function* (drawing, options, taken) {
  const { width, height } = drawing;
  const { depth, space, range } = options;
  const look = lookOf(options, "linear");
  const { layers = [], packet } = taken;
  const channels = channelsOf(taken);
  const isHigh = range === "high";
  const whole = depth === 8 ? 8 : 16;
  const drawn =
    options.layers === "steps" && layers.length > 0
      ? yield* encodeLayers(
          { width, height, depth: whole },
          layers.map(({ name, opacity, draw }) => ({
            ...{ name, opacity },
            draw: Effect.map(draw, ({ picture, mask }) => ({
              picture: picture.read(look),
              mask: mask && mask.read(look),
            })),
          })),
        )
      : undefined;
  return yield* encodeTiff({
    ...{ width, height, channels, depth: isHigh ? 32 : whole },
    rows: fileRows(drawing, look, channels, options),
    profile: iccProfile(colorSpaces[space], isHigh),
    tags: taken.tags,
    layers: drawn,
    notes: packet && new Uint8Array(packet),
  });
});

/** From the quality of a JPEG to how far a JPEG XL is, as libjxl does it. */
export const distanceOf = (quality: number): number => {
  const percent = quality * 100;
  if (percent >= 100) return 0.05;
  if (percent >= 30) return 0.1 + (100 - percent) * 0.09;
  return (53 / 3000) * percent ** 2 - (23 / 20) * percent + 25;
};

const jxl: Encode = Effect.fnUntraced(function* (drawing, options, taken) {
  const { width, height } = drawing;
  const { depth, space, range, headroom, quality, loss } = options;
  const channels = channelsOf(taken);
  const { white, red, green, blue, curve } = colorSpaces[space];
  const pixels = yield* collect(
    drawing,
    channels,
    drawing.read(lookOf(options, "pq")),
    words,
    (value) => value,
  );
  const encoder = yield* PictureEncoder;
  const isHigh = range === "high";
  const file = yield* encoder
    .jxl({
      ...{ width, height, channels, pixels },
      depth: depth === 32 ? 16 : depth,
      chromaticities: [white, red, green, blue].flat(),
      transfer: isHigh ? "pq" : curve,
      ...(isHigh && { peakNits: WhiteNits * 2 ** headroom }),
      distance: loss === "none" ? 0 : distanceOf(quality),
      exif: exifOf(taken),
    })
    .pipe(Effect.mapError(refused));
  const { packet } = taken;
  return yield* Effect.try({
    try: () =>
      new Blob([packet ? withJxlPacket(file, packet) : file], {
        type: "image/jxl",
      }),
    catch: failed,
  });
});

const avif: Encode = Effect.fnUntraced(function* (drawing, options, taken) {
  const { width, height } = drawing;
  const { quality } = options;
  const depth =
    options.depth === 8 || options.depth === 12 ? options.depth : 10;
  const pixels = yield* collect(
    drawing,
    4,
    drawing.read(lookOf(options, "pq")),
    (length) =>
      depth === 8 ? new Uint8Array(length) : new Uint16Array(length),
    (value) => toDepth(value, depth),
  );
  const encoder = yield* PictureEncoder;
  const file = yield* encoder
    .avif({
      width,
      height,
      depth,
      quality,
      pixels,
    })
    .pipe(Effect.mapError(refused));
  const codes = codesOf(options) ?? [1, CurveCodes.standard];
  const notes = { exif: exifOf(taken), packet: taken.packet };
  return yield* Effect.try({
    try: () =>
      new Blob([withAvifNotes(file, codes, notes)], {
        type: "image/avif",
      }),
    catch: failed,
  });
});

const encoders: Readonly<Record<ExportFormat, Encode>> = {
  "image/jpeg": jpeg,
  "image/jxl": jxl,
  "image/avif": avif,
  "image/tiff": tiff,
  "image/png": png,
  "image/webp": webp,
};

/** A drawn photo as a file, which says what its colors are and how it was taken. */
export const encodeDrawing: Encode = (drawing, options, taken) =>
  Effect.flatMap(
    Effect.try({ try: () => toSay(taken, options), catch: failed }),
    (said) => encoders[options.type](drawing, options, said),
  );
