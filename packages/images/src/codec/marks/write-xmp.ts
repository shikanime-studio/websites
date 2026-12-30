import type { XmpDamaged } from "../../errors";
import type { Span, XmpPacket } from "./xmp";
import { Result } from "effect";
import { damaged, isCharacter, parseXmp } from "./xmp";

/**
 * Changes single values of an XMP packet and leaves every other character as it
 * is, also what no one here knows. One that is damaged is not touched.
 */

/** A value to write, or `null` to take it out. */
export interface XmpValue {
  readonly namespace: string;
  /** What to call the namespace in a packet that does not have it yet. */
  readonly prefix: string;
  readonly name: string;
  readonly value: string | null;
}

const put = (xml: string, { start, end }: Span, text: string): string =>
  xml.slice(0, start) + text + xml.slice(end);

/** Also what a reader would take for room, or for another end of a line. */
const Unsafe = /[&<>"'\t\n\r]|^ | $/g;

function escape(value: string): string {
  for (const char of value) {
    if (!isCharacter(char.codePointAt(0)!)) {
      throw damaged("XML can't hold this value");
    }
  }
  return value.replace(Unsafe, (char) => `&#${char.codePointAt(0)};`);
}

/** The prefix for a namespace, and what has to be said of it first. */
function prefixFor(
  { names }: XmpPacket,
  { namespace, prefix }: XmpValue,
): readonly [prefix: string, declared: string] {
  for (const [known, uri] of names) {
    // An attribute without a prefix is in no namespace.
    if (uri === namespace && known !== "") return [known, ""];
  }
  let free = prefix;
  for (let n = 1; names.has(free); n++) free = `${prefix}${n}`;
  return [free, ` xmlns:${free}="${escape(namespace)}"`];
}

const Around = /\s*$/;
const Space = /\s/;

function change(xml: string, packet: XmpPacket, wanted: XmpValue): string {
  const { namespace, name, value } = wanted;
  const now = packet.written.get(namespace + name);
  if (value === null) {
    if (!now) return xml;
    if (now.kind === "attribute") return put(xml, now.whole, "");
    // With the room before it, or an empty line would stay.
    const [room = ""] = Around.exec(xml.slice(0, now.whole.start)) ?? [];
    const start = now.whole.start - room.length;
    return put(xml, { start, end: now.whole.end }, "");
  }
  if (now?.value === value && now.raw) return xml;
  const text = escape(value);
  if (now?.raw) return put(xml, now.raw, text);
  if (now) {
    const { start, end } = now.whole;
    const isEmpty = xml[end - 2] === "/";
    // A list or a structure says more than this value could.
    if (!isEmpty) throw damaged(`"${name}" is no single value`);
    const tag = xml.slice(start + 1, end - 2).trimEnd();
    if (Space.test(tag)) throw damaged(`"${name}" is no single value`);
    return put(xml, now.whole, `<${tag}>${text}</${tag}>`);
  }
  if (packet.opening === null) throw damaged("It has no place for a value");
  const [prefix, declared] = prefixFor(packet, wanted);
  const at = { start: packet.opening, end: packet.opening };
  return put(xml, at, `${declared} ${prefix}:${name}="${text}"`);
}

/** The packet with these values, and all the rest as it was. */
export const setXmp = (
  xml: string,
  values: readonly XmpValue[],
): Result.Result<string, XmpDamaged> =>
  values.reduce(
    (before: Result.Result<string, XmpDamaged>, value) =>
      Result.flatMap(before, (text) =>
        Result.flatMap(parseXmp(text), (packet) =>
          Result.try({
            try: () => change(text, packet, value),
            catch: (cause) => damaged(String(cause)),
          }),
        ),
      ),
    // Also without a value, one that is damaged is not one to go on with.
    Result.map(parseXmp(xml), () => xml),
  );

const encoder = new TextEncoder();
export const encodeXmp = (xml: string): Uint8Array<ArrayBuffer> =>
  encoder.encode(xml);

const Trailer = /<\?xpacket end=/;
const RoomBefore = /[ \t\r\n]*$/;

/** Lines, as other apps have to show a packet. */
const LineLength = 100;
const roomOf = (length: number): string =>
  `${" ".repeat(LineLength - 1)}\n`
    .repeat(Math.ceil(length / LineLength))
    .slice(0, length);

/**
 * The same packet in exactly this many bytes. Apps leave room at the end of a
 * packet, so that a photo needs not to be written anew for a longer value.
 * Nothing when the room is not enough.
 */
export function fitXmp(
  xml: string,
  length: number,
): Result.Result<string | null, XmpDamaged> {
  const more = length - encodeXmp(xml).length;
  if (more === 0) return Result.succeed(xml);
  return Result.map(parseXmp(xml), ({ end }) => {
    const trailer = xml.slice(end).search(Trailer);
    const at = trailer === -1 ? xml.length : end + trailer;
    if (more > 0) return put(xml, { start: at, end: at }, roomOf(more));
    const [room = ""] = RoomBefore.exec(xml.slice(end, at)) ?? [];
    if (room.length < -more) return null;
    return put(xml, { start: at + more, end: at }, "");
  });
}

const Rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

/** A packet that says nothing yet. */
export const emptyXmp = [
  `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>`,
  `<x:xmpmeta xmlns:x="adobe:ns:meta/">`,
  ` <rdf:RDF xmlns:rdf="${Rdf}">`,
  `  <rdf:Description rdf:about=""/>`,
  ` </rdf:RDF>`,
  `</x:xmpmeta>`,
  `<?xpacket end="w"?>`,
].join("\n");
