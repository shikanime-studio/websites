import type { Effect } from "effect";
import type { ByteRange } from "./file-view";
import { OrientationTagId, ShortExifType } from "./exif/exif";

/** A JPEG that a camera put in a RAW file. */
export interface EmbeddedJpeg extends ByteRange {
  /** How to turn it, as EXIF counts, where the JPEG may not say so itself. */
  readonly orientation?: number | undefined;
}

/** The bytes of a part of the file, or as many of them as there are. */
export type ReadBytes<E> = (range: ByteRange) => Effect.Effect<DataView, E>;

/** Looks for the JPEG with a few small reads; `null` when there is none. */
export type FindJpeg = <E>(
  read: ReadBytes<E>,
) => Effect.Effect<EmbeddedJpeg | null, E>;

/** Upright, and not mirrored. */
export const Upright = 1;

const Head = [0xff, 0xd8];
/** A segment of EXIF: its marker, its length, its name and a TIFF file. */
const ExifStart = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0];
const TiffStart = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8];

/**
 * What to put in place of the first two bytes of a JPEG that says nothing about
 * how to turn it, so that whatever draws it does.
 */
export function headWith(orientation: number): Uint8Array<ArrayBuffer> {
  const directory = new DataView(new ArrayBuffer(18));
  directory.setUint16(0, 1);
  directory.setUint16(2, OrientationTagId);
  directory.setUint16(4, ShortExifType);
  directory.setUint32(6, 1);
  directory.setUint16(10, orientation);
  return Uint8Array.from([
    ...[...Head, ...ExifStart, ...TiffStart],
    ...new Uint8Array(directory.buffer),
  ]);
}
