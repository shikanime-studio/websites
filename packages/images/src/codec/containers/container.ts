import type { Bytes } from "../../output/bytes";
import { NotesDamaged } from "../../errors";

/** The notes of a photo, as they are in its file. */
export interface Held {
  /** As a TIFF, which is what EXIF is. */
  readonly exif: Uint8Array | null;
  /** A packet of XMP. */
  readonly xmp: Uint8Array | null;
}

/** Notes to put in a file. One that is not given stays as it is. */
export interface NewNotes {
  readonly exif?: Uint8Array | undefined;
  readonly xmp?: Uint8Array | undefined;
}

/**
 * How a format keeps notes next to the picture. Both throw `NotesDamaged` for a
 * file that is not as its standard says, so that nobody writes into it.
 */
export interface Container {
  readonly read: (file: Uint8Array) => Held;
  /** The same file with other notes. No byte of the picture is another one. */
  readonly put: (file: Uint8Array, notes: NewNotes) => Bytes;
}

export const damaged = (reason: string): NotesDamaged =>
  new NotesDamaged({ reason });

export const viewOf = ({
  buffer,
  byteOffset,
  byteLength,
}: Uint8Array): DataView => new DataView(buffer, byteOffset, byteLength);

/** Four letters, which name a part of a file. */
export const nameAt = (bytes: Uint8Array, at: number): string =>
  String.fromCharCode(...bytes.subarray(at, at + 4));

/** The only one of these, as two apps would each go by another one. */
export function onlyOne<A>(all: readonly A[], what: string): A | undefined {
  if (all.length > 1) throw damaged(`It has ${what} twice`);
  return all[0];
}

/** Before the TIFF, in files of some apps. */
const Prefix = [0x45, 0x78, 0x69, 0x66, 0, 0];

/** EXIF without the word that a JPEG has in front of it. */
export const withoutPrefix = (exif: Uint8Array): Uint8Array =>
  Prefix.every((byte, i) => exif[i] === byte)
    ? exif.subarray(Prefix.length)
    : exif;
