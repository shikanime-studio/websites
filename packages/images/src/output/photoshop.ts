import type { Scope } from "effect";
import type { Pixels } from "../engine/passes/deliver";
import type { DrawFailed } from "../errors";
import type { Bytes } from "./bytes";
import { Effect, Stream } from "effect";
import { concat, latin, u16, u32 } from "./bytes";
import { deflatingEach } from "./deflating";
import { toFileBytes } from "./pixels";
import { subtractLeft } from "./tiff";

/**
 * Layers the way Photoshop keeps them in a TIFF. The standard has none, but how
 * Photoshop does it is published, and other programs read it too: "Adobe
 * Photoshop TIFF Technical Notes" and "Adobe Photoshop File Formats
 * Specification".
 */

/** What a layer looks like, as rows of pixels from the top. */
export interface LayerRows<E> {
  readonly picture: Stream.Stream<Pixels, E>;
  /** How much of it shows is the opacity of these. */
  readonly mask: Stream.Stream<Pixels, E> | null;
}

export interface Layer<E> {
  readonly name: string;
  /** From 0 to 1. */
  readonly opacity: number;
  /** Drawn when those below are written, and let go when it is. */
  readonly draw: Effect.Effect<LayerRows<E>, E, Scope.Scope>;
}

export interface LayerShape {
  readonly width: number;
  readonly height: number;
  readonly depth: 8 | 16;
}

/** The numbers that Photoshop has for channels. */
const Channel = { opacity: 0xffff, red: 0, green: 1, blue: 2, mask: 0xfffe };
/** Of a pixel: red, green, blue and opacity. */
const Opacity = 3;
/** As zlib has it, each number as its difference from the one on its left. */
const ZipPredicted = 2 + 1;
const Signature = "8BIM";
/** Pixels with no bits of the kind that say nothing, as from version 5 on. */
const Flags = 8;
/** The name at the start of a layer is of one byte a letter, and this long. */
const MostLetters = 31;

const padTo = (bytes: Uint8Array, step: number): Bytes =>
  concat(bytes, new Uint8Array((step - (bytes.length % step)) % step));

const withLength = (bytes: Uint8Array): Bytes =>
  concat(u32(bytes.length), bytes);

/** Some rows of one color, or of the opacity, packed less than they will be. */
export function planeOf(
  pixels: Pixels,
  channel: number,
  { width, depth }: Pick<LayerShape, "width" | "depth">,
): Bytes {
  const plane = new Uint16Array(pixels.length / 4);
  for (let i = 0; i < plane.length; i++) plane[i] = pixels[i * 4 + channel]!;
  const bytes = toFileBytes(plane, depth);
  return subtractLeft(bytes, (width * depth) / 8, 1, depth === 8 ? 1 : 2);
}

const plainLetter = /^[\x20-\x7E]$/;

/** The name in letters that all programs know, and as it is. */
const nameOf = (name: string): { short: Bytes; whole: Bytes } => {
  const plain = Array.from(name, (letter) =>
    plainLetter.test(letter) ? letter : "?",
  )
    .slice(0, MostLetters)
    .join("");
  const letters = Array.from({ length: name.length }, (_, i) =>
    name.charCodeAt(i),
  );
  return {
    short: padTo(concat(Uint8Array.of(plain.length), latin(plain)), 4),
    whole: concat(
      latin(`${Signature}luni`),
      withLength(padTo(concat(u32(name.length), u16(...letters)), 4)),
    ),
  };
};

/** Where a layer is, and how long each of its channels. */
function recordOf(
  { name, opacity }: Pick<Layer<never>, "name" | "opacity">,
  { width, height }: LayerShape,
  channels: ReadonlyArray<readonly [id: number, length: number]>,
): Bytes {
  const place = u32(0, 0, height, width);
  const hasMask = channels.some(([id]) => id === Channel.mask);
  const { short, whole } = nameOf(name);
  return concat(
    place,
    u16(channels.length),
    ...channels.map(([id, length]) => concat(u16(id), u32(length))),
    latin(`${Signature}norm`),
    // Then: on nothing but what is below, how it is kept, and nothing.
    Uint8Array.of(Math.round(opacity * 0xff), 0, Flags, 0),
    withLength(
      concat(
        withLength(hasMask ? concat(place, u32(0)) : new Uint8Array()),
        // No colors are left out.
        u32(0),
        short,
        whole,
      ),
    ),
  );
}

/** The channels of a layer, each packed by itself. */
const channelsOf = Effect.fnUntraced(function* <E>(
  { picture, mask }: LayerRows<E>,
  shape: LayerShape,
) {
  const planes = [
    ...([[Channel.opacity, Opacity]] as const),
    ...([Channel.red, Channel.green, Channel.blue] as const).map(
      (id) => [id, id] as const,
    ),
  ];
  const packed = yield* deflatingEach(
    Stream.map(picture, (pixels) =>
      planes.map(([, from]) => planeOf(pixels, from, shape)),
    ),
    planes.length,
  );
  const covered = mask
    ? yield* deflatingEach(
        Stream.map(mask, (pixels) => [planeOf(pixels, Opacity, shape)]),
        1,
      )
    : [];
  return [
    ...packed.map((bytes, i) => ({ id: planes[i]![0], bytes })),
    ...covered.map((bytes) => ({ id: Channel.mask, bytes })),
  ];
});

/** Layers from the lowest, for the tag `ImageSourceData` of a TIFF. */
export const encodeLayers = Effect.fnUntraced(function* <E>(
  shape: LayerShape,
  layers: readonly Layer<E>[],
): Effect.fn.Return<Blob, DrawFailed | E> {
  const written = yield* Effect.forEach(layers, (layer) =>
    layer.draw.pipe(
      Effect.flatMap((rows) => channelsOf(rows, shape)),
      Effect.scoped,
      Effect.map((channels) => ({ layer, channels })),
    ),
  );
  const start = u16(ZipPredicted);
  const head = concat(
    u16(layers.length),
    ...written.map(({ layer, channels }) =>
      recordOf(
        layer,
        shape,
        channels.map(({ id, bytes }) => [id, start.length + bytes.size]),
      ),
    ),
  );
  const pixels = written.flatMap(({ channels }) =>
    channels.flatMap(({ bytes }) => [start, bytes]),
  );
  const info = new Blob([head, ...pixels]);
  const rest = (4 - (info.size % 4)) % 4;
  return new Blob([
    latin("Adobe Photoshop Document Data Block\0"),
    latin(`${Signature}${shape.depth === 16 ? "Lr16" : "Layr"}`),
    u32(info.size + rest),
    info,
    new Uint8Array(rest),
  ]);
});
