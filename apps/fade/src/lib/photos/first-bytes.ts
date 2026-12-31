import { Effect } from "effect";

/**
 * What a photo or a video is, by its first bytes. It is asked only when a name
 * says nothing, so it knows what a camera, a phone or a photo app writes.
 */

/** Enough to come to the maker of the camera in a TIFF. */
const Read = 64 * 1024;

const textAt = (view: DataView, at: number, length: number): string =>
  at + length > view.byteLength
    ? ""
    : String.fromCharCode(
        ...new Uint8Array(view.buffer, view.byteOffset + at, length),
      );

/** What files begin with, the longer beginnings first. */
const Beginnings: ReadonlyArray<readonly [start: string, type: string]> = [
  ["FUJIFILMCCD-RAW", "image/x-fujifilm-raf"],
  ["\0\0\0\fJXL \r\n\x87\n", "image/jxl"],
  ["\x89PNG\r\n\x1A\n", "image/png"],
  ["GIF87a", "image/gif"],
  ["GIF89a", "image/gif"],
  ["8BPS", "image/vnd.adobe.photoshop"],
  ["IIU\0", "image/x-panasonic-rw2"],
  ["IIRO", "image/x-olympus-orf"],
  ["IIRS", "image/x-olympus-orf"],
  ["MMOR", "image/x-olympus-orf"],
  ["\x1AE\xDF\xA3", "video/webm"],
  ["\0\0\x01\0", "image/x-icon"],
  ["\xFF\xD8\xFF", "image/jpeg"],
  ["\xFF\n", "image/jxl"],
  ["BM", "image/bmp"],
];

/** The brands of files that are made of boxes. Any other one is a video. */
const Brands: Readonly<Record<string, string>> = {
  ...{ avif: "image/avif", avis: "image/avif" },
  ...{ heic: "image/heic", heix: "image/heic", mif1: "image/heif" },
  ...{ hevc: "image/heic-sequence", hevx: "image/heic-sequence" },
  ...{ msf1: "image/heif-sequence", "crx ": "image/x-canon-cr3" },
  "qt  ": "video/quicktime",
};

const Tag = { make: 271, dngVersion: 50706 } as const;
/** The size of one entry in a directory of a TIFF. */
const EntrySize = 12;

/** Cameras that write a TIFF, and only say so in who made them. */
const Makers: ReadonlyArray<readonly [start: string, type: string]> = [
  ["SONY", "image/x-sony-arw"],
  ["NIKON", "image/x-nikon-nef"],
];

/** The photos from a sensor are TIFFs too. */
function tiffType(view: DataView): string {
  const plain = "image/tiff";
  if (textAt(view, 8, 2) === "CR") return "image/x-canon-cr2";
  if (view.byteLength < 8) return plain;
  const isLittle = textAt(view, 0, 2) === "II";
  const directory = view.getUint32(4, isLittle);
  if (directory + 2 > view.byteLength) return plain;
  let type = plain;
  for (let left = view.getUint16(directory, isLittle); left > 0; left -= 1) {
    const entry = directory + 2 + (left - 1) * EntrySize;
    if (entry + EntrySize > view.byteLength) continue;
    const tag = view.getUint16(entry, isLittle);
    if (tag === Tag.dngVersion) return "image/x-adobe-dng";
    if (tag !== Tag.make) continue;
    const make = textAt(view, view.getUint32(entry + 8, isLittle), 5);
    type = Makers.find(([start]) => make.startsWith(start))?.[1] ?? type;
  }
  return type;
}

/** The type of a file that begins with these bytes, if it is one of these. */
export function typeOfBytes(view: DataView): string | undefined {
  const start = textAt(view, 0, 4);
  if (start === "II*\0" || start === "MM\0*") return tiffType(view);
  if (start === "RIFF") {
    const kind = textAt(view, 8, 4);
    if (kind === "WEBP") return "image/webp";
    return kind === "AVI " ? "video/vnd.avi" : undefined;
  }
  if (textAt(view, 4, 4) === "ftyp") {
    const brand = textAt(view, 8, 4);
    return Object.hasOwn(Brands, brand) ? Brands[brand] : "video/mp4";
  }
  return Beginnings.find(
    ([beginning]) => textAt(view, 0, beginning.length) === beginning,
  )?.[1];
}

/** Reads only the beginning, however large the file is. */
export const typeByFirstBytes = (file: Blob) =>
  Effect.tryPromise(() => file.slice(0, Read).arrayBuffer()).pipe(
    Effect.map((bytes) => typeOfBytes(new DataView(bytes))),
  );
