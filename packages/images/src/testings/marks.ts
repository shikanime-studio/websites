import type { Marks } from "../codec/marks/marks";
import { TextEncoder } from "node:util";
import * as fc from "fast-check";
import { Flags, StarCounts } from "../codec/marks/marks";

/** Marks, and every way that apps are known to write them. */

export const anyMarks: fc.Arbitrary<Marks> = fc.record(
  { stars: fc.constantFrom(...StarCounts), flag: fc.constantFrom(...Flags) },
  { requiredKeys: [] },
);

/** What a file says that has these: nothing of a photo without a flag. */
export const saidOf = ({ stars, flag }: Marks): Marks => ({
  ...(stars !== undefined && { stars }),
  ...(flag !== undefined && flag !== "unmarked" && { flag }),
});

const Goods = { picked: "True", unmarked: null, rejected: "False" } as const;

/** Text that has to be escaped, and that looks like what is searched for. */
const otherText = fc.constantFrom(
  ...["", "a > b", "&lt;xmp:Rating&gt;3&lt;/xmp:Rating&gt;", "rêve 夢"],
);

export const xmpStyle = fc.record({
  isElement: fc.boolean(),
  /** Apps may pick other prefixes. */
  xmp: fc.constantFrom("xmp", "xap"),
  quote: fc.constantFrom("'", '"'),
  other: otherText,
});
export type XmpStyle =
  typeof xmpStyle extends fc.Arbitrary<infer A> ? A : never;

/** A packet with these marks, among other things. */
export function buildXmp(marks: Marks, style: XmpStyle): string {
  const { isElement, xmp, quote: q, other } = style;
  const { stars, flag } = marks;
  const good = flag && Goods[flag];
  const values = [
    ...(stars === undefined ? [] : [[`${xmp}:Rating`, `${stars}`]]),
    ...(good ? [["dm:good", good]] : []),
  ] as const;
  const attributes = values.map(([name, value]) => ` ${name}=${q}${value}${q}`);
  const elements = values.map(([name, value]) => `<${name}>${value}</${name}>`);
  return [
    `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>`,
    `<!-- <${xmp}:Rating>1</${xmp}:Rating> -->`,
    `<x:xmpmeta xmlns:x="adobe:ns:meta/">`,
    `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">`,
    `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"`,
    ` xmlns:${xmp}=${q}http://ns.adobe.com/xap/1.0/${q}`,
    ` xmlns:dm="http://ns.adobe.com/xmp/1.0/DynamicMedia/"`,
    ` dc:format="${other}"${isElement ? "" : attributes.join("")}>`,
    // The stars of something else, such as a photo that this was made from.
    `<dc:source><rdf:Description ${xmp}:Rating="1"/></dc:source>`,
    `<dc:title><rdf:Alt><rdf:li>${other}</rdf:li></rdf:Alt></dc:title>`,
    isElement ? elements.join("\n ") : "",
    `</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`,
  ].join("\n");
}

const encode = (text: string) => new TextEncoder().encode(text);

const segment = (marker: number, header: string, body: Uint8Array) => {
  const length = 2 + header.length + body.length;
  return [0xff, marker, length >> 8, length & 0xff, ...encode(header), ...body];
};

/** A JPEG with notes in it, and a picture that must stay as it is. */
export const buildJpeg = (
  notes: { readonly xmp?: string; readonly exif?: Uint8Array },
  before: Uint8Array = new Uint8Array(),
  picture: Uint8Array = new Uint8Array(8),
): Uint8Array<ArrayBuffer> =>
  new Uint8Array([
    ...[0xff, 0xd8],
    ...segment(0xe0, "JFIF\0", before),
    ...(notes.exif ? segment(0xe1, "Exif\0\0", notes.exif) : []),
    ...(notes.xmp === undefined
      ? []
      : segment(0xe1, "http://ns.adobe.com/xap/1.0/\0", encode(notes.xmp))),
    ...[0xff, 0xda, 0, 2],
    ...picture,
    ...[0xff, 0xd9],
  ]);
