import type { Bytes } from "../../output/bytes";
import type { Container, NewNotes } from "./container";
import { concat, latin } from "../../output/bytes";
import { damaged, nameAt, onlyOne, viewOf, withoutPrefix } from "./container";

/**
 * A WebP is a list of chunks. One with more than a picture starts with a chunk
 * that says so, and how large the picture is.
 */

interface Chunk {
  readonly name: string;
  readonly body: Uint8Array;
}

const HeaderSize = 12;
const Has = { opacity: 0x10, exif: 0x08, xmp: 0x04 } as const;
const [Extended, Exif, Xmp] = ["VP8X", "EXIF", "XMP "] as const;
/** Sides of a picture have 14 bits. */
const SideBits = 14;
const Side = 2 ** SideBits - 1;

/** The lowest byte first, as all numbers of a WebP. */
const little = (value: number, size: number): Uint8Array =>
  Uint8Array.from({ length: size }, (_, i) => value >>> (8 * i));

function chunksOf(file: Uint8Array): readonly Chunk[] {
  const isWebp =
    file.length > HeaderSize &&
    nameAt(file, 0) === "RIFF" &&
    nameAt(file, 8) === "WEBP";
  if (!isWebp) throw damaged("It does not start like a WebP");
  const view = viewOf(file);
  const length = view.getUint32(4, true) + 8;
  // What lies behind it would get lost, and so would what is not there.
  if (length !== file.length) throw damaged("This WebP has another length");
  const chunks: Chunk[] = [];
  for (let at = HeaderSize; at < file.length;) {
    const size = at + 8 <= file.length ? view.getUint32(at + 4, true) : -1;
    const from = at + 8;
    const end = from + size + (size % 2);
    if (size < 0 || end > file.length) {
      throw damaged("This WebP is cut short");
    }
    const body = file.subarray(from, from + size);
    chunks.push({ name: nameAt(file, at), body });
    at = end;
  }
  return chunks;
}

const writeChunk = ({ name, body }: Chunk): Bytes =>
  concat(
    ...[latin(name), little(body.length, 4), body],
    new Uint8Array(body.length % 2),
  );

interface Picture {
  readonly width: number;
  readonly height: number;
  readonly hasOpacity: boolean;
}

/** How large it is, as the picture itself says. */
function pictureIn(chunks: readonly Chunk[]): Picture {
  const lossless = chunks.find(({ name }) => name === "VP8L")?.body;
  if (lossless && lossless.length >= 5 && lossless[0] === 0x2f) {
    const bits = viewOf(lossless).getUint32(1, true);
    return {
      width: (bits & Side) + 1,
      height: ((bits >>> SideBits) & Side) + 1,
      hasOpacity: ((bits >>> (2 * SideBits)) & 1) === 1,
    };
  }
  const lossy = chunks.find(({ name }) => name === "VP8 ")?.body;
  if (lossy && lossy.length >= 10 && lossy[3] === 0x9d) {
    const view = viewOf(lossy);
    const [width, height] = [6, 8].map((at) => view.getUint16(at, true) & Side);
    if (width && height) return { width, height, hasOpacity: false };
  }
  throw damaged("Nothing says how large this WebP is");
}

function firstOf({ width, height, hasOpacity }: Picture): Uint8Array {
  const flags = hasOpacity ? Has.opacity : 0;
  return concat(little(flags, 4), little(width - 1, 3), little(height - 1, 3));
}

/** With these in the place of the old ones, or behind the picture. */
const withNotes = (
  chunks: readonly Chunk[],
  { exif, xmp }: NewNotes,
): readonly Chunk[] =>
  [
    ...(exif ? [{ name: Exif, body: exif }] : []),
    ...(xmp ? [{ name: Xmp, body: xmp }] : []),
  ].reduce(
    (all: readonly Chunk[], note) =>
      all.some(({ name }) => name === note.name)
        ? all.map((chunk) => (chunk.name === note.name ? note : chunk))
        : [...all, note],
    chunks,
  );

const noteIn = (chunks: readonly Chunk[], note: string) =>
  onlyOne(
    chunks.filter(({ name }) => name === note),
    note.trim(),
  );

export const webp: Container = {
  read(file) {
    const chunks = chunksOf(file);
    const exif = noteIn(chunks, Exif);
    return {
      exif: exif ? withoutPrefix(exif.body) : null,
      xmp: noteIn(chunks, Xmp)?.body ?? null,
    };
  },
  put(file, notes) {
    const before = chunksOf(file);
    const first = before.find(({ name }) => name === Extended);
    const others = before.filter((chunk) => chunk !== first);
    const chunks = withNotes(others, notes);
    const about = new Uint8Array(first?.body ?? firstOf(pictureIn(before)));
    about[0]! |=
      (noteIn(chunks, Exif) ? Has.exif : 0) |
      (noteIn(chunks, Xmp) ? Has.xmp : 0);
    const body = concat(
      latin("WEBP"),
      ...[{ name: Extended, body: about }, ...chunks].map(writeChunk),
    );
    return concat(latin("RIFF"), little(body.length, 4), body);
  },
};
