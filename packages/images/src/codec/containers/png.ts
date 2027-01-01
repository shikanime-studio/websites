import type { Bytes } from "../../output/bytes";
import type { Container } from "./container";
import { concat, latin } from "../../output/bytes";
import { pngChunk } from "../../output/png-chunk";
import { damaged, nameAt, onlyOne, viewOf } from "./container";

/** A PNG is a list of chunks, each with its length, its name and a checksum. */

interface Chunk {
  readonly name: string;
  readonly start: number;
  readonly end: number;
  readonly body: Uint8Array;
}

const Signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
/** What a chunk takes besides its body. */
const Around = 12;
const XmpWord = "XML:com.adobe.xmp\0";
/** Not packed, and in no language. */
const XmpHeader = `${XmpWord}\0\0\0\0`;
/** How older programs wrote EXIF and XMP. Others may go by that. */
const OldNote = /^Raw profile type (?:exif|app1|xmp)\0/i;
const Texts: ReadonlySet<string> = new Set(["tEXt", "zTXt", "iTXt"]);
/** As long as the name of any note that counts here. */
const LongestWord = 64;

const wordOf = (body: Uint8Array): string =>
  String.fromCharCode(...body.subarray(0, LongestWord));

function chunksOf(file: Uint8Array): readonly Chunk[] {
  if (!Signature.every((byte, i) => file[i] === byte)) {
    throw damaged("It does not start like a PNG");
  }
  const view = viewOf(file);
  const chunks: Chunk[] = [];
  let at: number = Signature.length;
  while (chunks.at(-1)?.name !== "IEND") {
    if (at + Around > file.length) throw damaged("This PNG has no end");
    const end = at + Around + view.getUint32(at);
    if (end > file.length) throw damaged("This PNG is cut short");
    const body = file.subarray(at + 8, end - 4);
    chunks.push({ name: nameAt(file, at + 4), start: at, end, body });
    at = end;
  }
  return chunks;
}

const isXmp = ({ name, body }: Chunk): boolean =>
  name === "iTXt" && wordOf(body).startsWith(XmpWord);

/** What stands behind its two flags, its language and its name in that. */
function packetIn(body: Uint8Array): Uint8Array {
  if (body[XmpWord.length] !== 0) throw damaged("Its XMP is packed");
  const language = body.indexOf(0, XmpWord.length + 2);
  const name = language < 0 ? -1 : body.indexOf(0, language + 1);
  if (name < 0) throw damaged("Its XMP has no start");
  return body.subarray(name + 1);
}

function notesIn(file: Uint8Array) {
  const chunks = chunksOf(file);
  const isOld = ({ name, body }: Chunk) =>
    Texts.has(name) && OldNote.test(wordOf(body));
  if (chunks.some(isOld)) throw damaged("It has notes of an older kind");
  const exif = onlyOne(
    chunks.filter(({ name }) => name === "eXIf"),
    "EXIF",
  );
  const xmp = onlyOne(chunks.filter(isXmp), "XMP");
  const picture = chunks.find(({ name }) => name === "IDAT");
  if (!picture) throw damaged("This PNG has no picture");
  return { exif, xmp, picture };
}

export const png: Container = {
  read(file) {
    const { exif, xmp } = notesIn(file);
    return { exif: exif?.body ?? null, xmp: xmp ? packetIn(xmp.body) : null };
  },
  put(file, notes) {
    const now = notesIn(file);
    // A new one goes right before the picture.
    const before = { start: now.picture.start, end: now.picture.start };
    const pieces = [
      ...(notes.exif
        ? [{ ...(now.exif ?? before), bytes: pngChunk("eXIf", notes.exif) }]
        : []),
      ...(notes.xmp
        ? [
            {
              ...(now.xmp ?? before),
              bytes: pngChunk("iTXt", latin(XmpHeader), notes.xmp),
            },
          ]
        : []),
    ].sort((one, other) => one.start - other.start);
    const parts: Uint8Array[] = [];
    let at = 0;
    for (const { start, end, bytes } of pieces) {
      parts.push(file.subarray(at, start), bytes);
      at = end;
    }
    return concat(...parts, file.subarray(at)) satisfies Bytes;
  },
};
