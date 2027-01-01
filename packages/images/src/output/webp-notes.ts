import type { Bytes } from "./bytes";
import { concat, latin } from "./bytes";

/**
 * Puts notes in a WebP of the browser, which writes none. A WebP is a list of
 * chunks. One with more than a picture starts with a chunk that says so.
 */

interface Chunk {
  readonly name: string;
  readonly body: Uint8Array;
}

const HeaderSize = 12;
const Has = { opacity: 0x10, exif: 0x08, xmp: 0x04 } as const;
const Extended = "VP8X";

const nameAt = (bytes: Uint8Array, at: number): string =>
  String.fromCharCode(...bytes.subarray(at, at + 4));

/** The lowest byte first, as all numbers of a WebP. */
const little = (value: number, size: number): Uint8Array =>
  Uint8Array.from({ length: size }, (_, i) => value >>> (8 * i));

function readChunks(file: Uint8Array): Chunk[] {
  if (nameAt(file, 0) !== "RIFF" || nameAt(file, 8) !== "WEBP") {
    throw new RangeError("This is not a WebP");
  }
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks: Chunk[] = [];
  for (let at = HeaderSize; at < file.length;) {
    const length = at + 8 <= file.length ? view.getUint32(at + 4, true) : -1;
    const from = at + 8;
    if (length < 0 || from + length > file.length) {
      throw new RangeError("This WebP is cut short");
    }
    const body = file.subarray(from, from + length);
    chunks.push({ name: nameAt(file, at), body });
    at = from + length + (length % 2);
  }
  return chunks;
}

const writeChunk = ({ name, body }: Chunk): Bytes =>
  concat(
    ...[latin(name), little(body.length, 4), body],
    new Uint8Array(body.length % 2),
  );

export interface WebpNotes {
  readonly exif: Uint8Array | null;
  readonly packet?: Uint8Array | undefined;
}

/** What is said of a picture that had no such chunk yet. */
export interface WebpPicture {
  readonly width: number;
  readonly height: number;
  readonly hasOpacity: boolean;
}

export function withWebpNotes(
  file: Uint8Array,
  { width, height, hasOpacity }: WebpPicture,
  { exif, packet }: WebpNotes,
): Bytes {
  const chunks = readChunks(file);
  const flags =
    chunks.find(({ name }) => name === Extended)?.body[0] ??
    (hasOpacity ? Has.opacity : 0);
  const all = flags | (exif ? Has.exif : 0) | (packet ? Has.xmp : 0);
  const first: Chunk = {
    name: Extended,
    body: concat(little(all, 4), little(width - 1, 3), little(height - 1, 3)),
  };
  const body = concat(
    latin("WEBP"),
    ...[
      first,
      ...chunks.filter(({ name }) => name !== Extended),
      ...(exif ? [{ name: "EXIF", body: exif }] : []),
      ...(packet ? [{ name: "XMP ", body: packet }] : []),
    ].map(writeChunk),
  );
  return concat(latin("RIFF"), little(body.length, 4), body);
}
