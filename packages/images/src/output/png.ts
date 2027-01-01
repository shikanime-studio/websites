import type { Stream } from "effect";
import type { DrawFailed } from "../errors";
import type { Bytes } from "./bytes";
import type { Channels } from "./pixels";
import { Effect, Stream as Streams } from "effect";
import { concat, deflate, latin, u32 } from "./bytes";
import { deflating } from "./deflating";
import { crcWith, pngChunk } from "./png-chunk";

/** Photos as PNG, with up to 16 bits a color, in any color space. */

/** The checksum of data that may be too large to hold twice. */
async function chunkOf(name: string, data: Blob): Promise<BlobPart[]> {
  let crc = crcWith(-1, latin(name));
  const step = 2 ** 24;
  for (let at = 0; at < data.size; at += step) {
    const bytes = await data.slice(at, at + step).arrayBuffer();
    crc = crcWith(crc, new Uint8Array(bytes));
  }
  return [concat(u32(data.size), latin(name)), data, u32(~crc >>> 0)];
}

/**
 * Rows as differences from what is left, above, or between (Paeth), of which
 * photos have the smallest. `above` is the row before the first.
 */
export function filterRows(
  bytes: Uint8Array,
  rowBytes: number,
  pixelBytes: number,
  above: Uint8Array,
): Bytes {
  const rows = bytes.length / rowBytes;
  const filtered = new Uint8Array(bytes.length + rows);
  for (let row = 0; row < rows; row++) {
    const start = row * rowBytes;
    const to = start + row + 1;
    filtered[to - 1] = 4;
    const over = row === 0 ? above : bytes;
    const overStart = row === 0 ? 0 : start - rowBytes;
    for (let i = 0; i < rowBytes; i++) {
      const hasLeft = i >= pixelBytes;
      const left = hasLeft ? bytes[start + i - pixelBytes]! : 0;
      const up = over[overStart + i]!;
      const corner = hasLeft ? over[overStart + i - pixelBytes]! : 0;
      const [byLeft, byUp] = [Math.abs(up - corner), Math.abs(left - corner)];
      const byCorner = Math.abs(left + up - 2 * corner);
      let guess = corner;
      if (byLeft <= byUp && byLeft <= byCorner) guess = left;
      else if (byUp <= byCorner) guess = up;
      filtered[to + i] = bytes[start + i]! - guess;
    }
  }
  return filtered;
}

export interface PngPicture<E> {
  readonly width: number;
  readonly height: number;
  readonly depth: 8 | 16;
  readonly channels: Channels;
  /** Whole rows, some at a time, with the highest byte first. */
  readonly rows: Stream.Stream<Bytes, E>;
  readonly profile: { readonly name: string; readonly bytes: Bytes } | null;
  /**
   * The numbers of its colors and its curve in ITU-T H.273, for those who know
   * them. It goes before the profile.
   */
  readonly codes: readonly [primaries: number, curve: number] | null;
  readonly exif: Uint8Array | null;
  /** A packet of XMP. */
  readonly packet?: Uint8Array | undefined;
  /** Pixels to an inch. */
  readonly resolution: number;
}

/** Text that is not packed, and in no language. */
const XmpHeader = latin("XML:com.adobe.xmp\0\0\0\0\0");

const Signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ColorTypes = { 3: 2, 4: 6 } as const;

export const encodePng = Effect.fnUntraced(function* <E>(
  picture: PngPicture<E>,
): Effect.fn.Return<Blob, DrawFailed | E> {
  const { width, height, depth, channels, rows, profile, codes, exif, packet } =
    picture;
  const perMeter = Math.round(picture.resolution / 0.0254);
  const pixelBytes = (channels * depth) / 8;
  const rowBytes = width * pixelBytes;
  const data = yield* deflating(
    rows.pipe(
      Streams.mapAccum(
        () => new Uint8Array(rowBytes),
        (above, bytes) => [
          bytes.slice(bytes.length - rowBytes),
          [filterRows(bytes, rowBytes, pixelBytes, above)],
        ],
      ),
    ),
  );
  const color = ColorTypes[channels];
  const parts: BlobPart[] = [
    Uint8Array.from(Signature),
    pngChunk("IHDR", u32(width, height), Uint8Array.of(depth, color, 0, 0, 0)),
  ];
  if (codes) parts.push(pngChunk("cICP", Uint8Array.of(...codes, 0, 1)));
  if (profile) {
    const packed = yield* Effect.promise(() => deflate(profile.bytes));
    parts.push(pngChunk("iCCP", latin(`${profile.name}\0\0`), packed));
  }
  parts.push(pngChunk("pHYs", u32(perMeter, perMeter), Uint8Array.of(1)));
  if (exif) parts.push(pngChunk("eXIf", exif));
  if (packet) parts.push(pngChunk("iTXt", XmpHeader, packet));
  const image = yield* Effect.promise(() => chunkOf("IDAT", data));
  parts.push(...image, pngChunk("IEND"));
  return new Blob(parts, { type: "image/png" });
});
