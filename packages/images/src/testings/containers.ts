import type { Bytes } from "../output/bytes";
import * as fc from "fast-check";
import { concat, latin, u16, u32 } from "../output/bytes";
import { buildTiff } from "./exif";
import { buildXmp, xmpStyle } from "./marks";
import { plainWebp } from "./webp";

/** Small photos in formats that keep notes next to the picture. */

export interface Notes {
  readonly exif: Uint8Array | null;
  readonly xmp: Uint8Array | null;
}

export interface Photo {
  readonly mimeType: string;
  readonly bytes: Bytes;
  /** What stands for the picture, which can't be shown. */
  readonly picture: Uint8Array;
}

/** No one checks the sums in these, as browsers do. */
const pngPart = (name: string, ...body: readonly Uint8Array[]): Bytes => {
  const inside = concat(...body);
  return concat(u32(inside.length), latin(name), inside, u32(0));
};

export const buildPng = (
  picture: Uint8Array,
  { exif, xmp }: Notes,
  isBehind = false,
): Bytes => {
  const notes = [
    ...(exif ? [pngPart("eXIf", exif)] : []),
    ...(xmp
      ? [pngPart("iTXt", latin("XML:com.adobe.xmp\0\0\0en\0\0"), xmp)]
      : []),
  ];
  return concat(
    latin("\x89PNG\r\n\x1A\n"),
    pngPart("IHDR", new Uint8Array(13)),
    ...(isBehind ? [] : notes),
    ...[picture.subarray(0, 3), picture.subarray(3)].map((part) =>
      pngPart("IDAT", part),
    ),
    ...(isBehind ? notes : []),
    pngPart("IEND"),
  );
};

const box = (name: string, ...body: readonly Uint8Array[]): Bytes => {
  const inside = concat(...body);
  return concat(u32(inside.length + 8), latin(name), inside);
};

export interface HeifStyle {
  /** Whether the list of what is where comes before all that. */
  readonly isListFirst: boolean;
  /** Whether the picture is in two parts, or in the list itself. */
  readonly picture: "whole" | "parts" | "inside";
  /** Whether places count from a base, in eight bytes. */
  readonly hasBase: boolean;
  readonly hasLinks: boolean;
}

interface Item {
  readonly info: Bytes;
  readonly parts: readonly Uint8Array[];
  readonly isInside: boolean;
}

const infoOf = (id: number, kind: string) =>
  box("infe", u32(0x02000000), u16(id, 0), latin(kind));

/** The list of places, which begin at `start`. */
function placesOf(items: readonly Item[], start: number, hasBase: boolean) {
  const at = { file: start, box: 0 };
  return box(
    "iloc",
    ...[u32(0x01000000), u16(hasBase ? 0x4480 : 0x4400), u16(items.length)],
    ...items.flatMap(({ parts, isInside }, i) => {
      const where = isInside ? "box" : "file";
      const base = hasBase ? at[where] : 0;
      return [
        u16(i + 1, isInside ? 1 : 0, 0),
        ...(hasBase ? [u32(0, base)] : []),
        u16(parts.length),
        ...parts.map(({ length }) => {
          const place = u32(at[where] - base, length);
          at[where] += length;
          return place;
        }),
      ];
    }),
  );
}

export function buildHeif(
  picture: Uint8Array,
  { exif, xmp }: Notes,
  style: HeifStyle,
): Bytes {
  const isInside = style.picture === "inside";
  const split = style.picture === "parts" ? 3 : picture.length;
  const items: Item[] = [
    {
      ...{ info: infoOf(1, "hvc1"), isInside },
      parts: [picture.subarray(0, split), picture.subarray(split)].filter(
        ({ length }) => length > 0,
      ),
    },
  ];
  const add = (kind: string, data: Uint8Array) => {
    const info = infoOf(items.length + 1, kind);
    items.push({ info, parts: [data], isInside: false });
  };
  if (exif) add("Exif\0", concat(u32(6), latin("Exif\0\0"), exif));
  if (xmp) add("mime\0application/rdf+xml\0", xmp);
  const data = (inside: boolean) =>
    items.filter((item) => item.isInside === inside).flatMap((it) => it.parts);
  const meta = (start: number) =>
    box(
      ...(["meta", u32(0)] as const),
      box("hdlr", u32(0, 0), latin("pict"), new Uint8Array(13)),
      box("pitm", u32(0), u16(1)),
      placesOf(items, start, style.hasBase),
      box("iinf", u32(0), u16(items.length), ...items.map(({ info }) => info)),
      ...(style.hasLinks ? [box("iref", u32(0))] : []),
      ...(isInside ? [box("idat", ...data(true))] : []),
    );
  const type = box("ftyp", latin("heic"), u32(0), latin("mif1heic"));
  const rest = box("mdat", ...data(false));
  const first = type.length + 8;
  return style.isListFirst
    ? concat(type, meta(first + meta(0).length), rest)
    : concat(type, rest, meta(first));
}

/** One page, with its picture behind its tags. */
export function buildPicture(
  picture: Uint8Array,
  { littleEndian, maker }: { littleEndian: boolean; maker: string },
): Bytes {
  const [start, length] = [273, 279];
  const at = (from: number) =>
    buildTiff({
      littleEndian,
      entries: [
        { tag: 271, value: maker },
        { tag: start, value: from },
        { tag: length, value: picture.length },
      ],
    });
  const size = at(0).length;
  return concat(at(size), picture);
}

const exif = fc
  .tuple(fc.boolean(), fc.string({ unit: "grapheme-ascii", maxLength: 12 }))
  .map(([littleEndian, maker]) =>
    buildTiff({
      ...{ littleEndian, entries: [{ tag: 0x010f, value: maker }] },
      nested: [{ tag: 0x9003, value: "2026:12:30 20:00:00" }],
    }),
  );
const notes: fc.Arbitrary<Notes> = fc.record({
  exif: fc.option(exif),
  xmp: fc.option(
    xmpStyle.map((style) =>
      new TextEncoder().encode(buildXmp({ stars: 4 }, style)),
    ),
  ),
});
const picture = fc.uint8Array({ minLength: 8, maxLength: 64 });
const heifStyle: fc.Arbitrary<HeifStyle> = fc.record({
  isListFirst: fc.boolean(),
  picture: fc.constantFrom("whole", "parts", "inside"),
  ...{ hasBase: fc.boolean(), hasLinks: fc.boolean() },
});

/** One in any of these formats, with any notes or none. */
export const anyPhoto: fc.Arbitrary<Photo> = fc.oneof(
  fc.tuple(picture, notes, fc.boolean()).map(([picture, ...rest]) => ({
    ...{ mimeType: "image/png", picture },
    bytes: buildPng(picture, ...rest),
  })),
  picture.map((picture) => ({
    ...{ mimeType: "image/webp", picture },
    bytes: plainWebp(picture),
  })),
  fc
    .tuple(
      picture,
      fc.record({ littleEndian: fc.boolean(), maker: fc.string() }),
    )
    .map(([picture, style]) => ({
      ...{ mimeType: "image/tiff", picture },
      bytes: buildPicture(picture, style),
    })),
  fc
    .tuple(
      fc.constantFrom("image/heic", "image/heif", "image/avif"),
      ...([picture, notes, heifStyle] as const),
    )
    .map(([mimeType, picture, notes, style]) => ({
      ...{ mimeType, picture },
      bytes: buildHeif(picture, notes, style),
    })),
);
