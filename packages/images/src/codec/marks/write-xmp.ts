import type { XmpDamaged } from "../../errors";
import type { Span, Written, XmpPacket } from "./xmp";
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
  /**
   * How to write one that is not there yet. A long text is an element, where
   * quotes stay as they are. Most values are attributes.
   */
  readonly kind?: "attribute" | "element";
}

/** Texts to write as a list, or none to take it out. */
export interface XmpList extends Omit<XmpValue, "value" | "kind"> {
  /** One text in several languages, texts in any order, or in this one. */
  readonly list: "Alt" | "Bag" | "Seq";
  readonly items: readonly string[];
}

const put = (xml: string, { start, end }: Span, text: string): string =>
  xml.slice(0, start) + text + xml.slice(end);

/** Also what a reader would take for room, or for another end of a line. */
const Unsafe = /[&<>"'\t\n\r]|^ | $/g;
/** The same between two tags, but for the room at both ends. */
const UnsafeText = /[&<>\r]/g;

const codeOf = (char: string): string => `&#${char.codePointAt(0)};`;
const coded = (text: string): string => Array.from(text, codeOf).join("");

function checked(value: string): string {
  for (const char of value) {
    if (!isCharacter(char.codePointAt(0)!)) {
      throw damaged("XML can't hold this value");
    }
  }
  return value;
}

const escape = (value: string): string =>
  checked(value).replace(Unsafe, codeOf);

/** For between two tags, where a reader leaves out the room at both ends. */
function escapeText(value: string): string {
  const inner = checked(value).trim();
  const start = value.length - value.trimStart().length;
  return [
    coded(value.slice(0, start)),
    inner.replace(UnsafeText, codeOf),
    coded(value.slice(start + inner.length)),
  ].join("");
}

/** The prefix for a namespace, and what has to be said of it first. */
function prefixFor(
  { names }: XmpPacket,
  { namespace, prefix }: Pick<XmpValue, "namespace" | "prefix">,
): readonly [prefix: string, declared: string] {
  for (const [known, uri] of names) {
    // An attribute without a prefix is in no namespace.
    if (uri === namespace && known !== "") return [known, ""];
  }
  let free = prefix;
  for (let n = 1; names.has(free); n++) free = `${prefix}${n}`;
  return [free, ` xmlns:${free}="${escape(namespace)}"`];
}

const Space = /\s/;

/** The first tag that holds values, with one more element in it. */
function addElement(
  xml: string,
  { holder }: XmpPacket,
  name: string,
  element: string,
): string {
  if (holder === null) throw damaged(`It has no place for "${name}"`);
  const { end, isEmpty } = holder;
  if (!isEmpty) return put(xml, { start: end, end }, `\n${element}`);
  const around = { start: end - "/>".length, end };
  return put(xml, around, `>\n${element}\n</${holder.name}>`);
}

function change(xml: string, packet: XmpPacket, wanted: XmpValue): string {
  const { namespace, name, value } = wanted;
  const now = packet.written.get(namespace + name);
  if (value === null) {
    if (!now) return xml;
    if (now.kind === "attribute") return put(xml, now.whole, "");
    // With the room before it, or an empty line would stay.
    const start = xml.slice(0, now.whole.start).trimEnd().length;
    return put(xml, { start, end: now.whole.end }, "");
  }
  if (now?.value === value && now.raw) return xml;
  const isElement = (now?.kind ?? wanted.kind) === "element";
  const text = isElement ? escapeText(value) : escape(value);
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
  if (isElement) {
    const tag = `${prefix}:${name}`;
    const element = `<${tag}${declared}>${text}</${tag}>`;
    return addElement(xml, packet, name, element);
  }
  const at = { start: packet.opening, end: packet.opening };
  return put(xml, at, `${declared} ${prefix}:${name}="${text}"`);
}

const Rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

const isSameList = (written: Written | undefined, items: readonly string[]) =>
  written !== undefined &&
  written.items.length === items.length &&
  written.items.every(({ value }, i) => value === items[i]);

/** The list as it is written where there is none yet. */
function listElement(packet: XmpPacket, wanted: XmpList): string {
  const [prefix, declared] = prefixFor(packet, wanted);
  const [rdf, rdfDeclared] = prefixFor(packet, {
    ...{ namespace: Rdf, prefix: "rdf" },
  });
  const tag = `${prefix}:${wanted.name}`;
  const list = `${rdf}:${wanted.list}`;
  const language = wanted.list === "Alt" ? ' xml:lang="x-default"' : "";
  const items = wanted.items.map(
    (text) => `<${rdf}:li${language}>${escapeText(text)}</${rdf}:li>`,
  );
  return [
    `<${tag}${declared}${rdfDeclared}><${list}>`,
    ...items,
    `</${list}></${tag}>`,
  ].join("");
}

/** Other languages stay as they are. */
function changeList(xml: string, packet: XmpPacket, wanted: XmpList): string {
  const { namespace, name, items, list } = wanted;
  const now = packet.written.get(namespace + name);
  if (items.length > 0 && isSameList(now, items)) return xml;
  const text = now?.items.find((item) => item.isDefault) ?? now?.items[0];
  if (list === "Alt" && items[0] !== undefined && text?.raw) {
    return put(xml, text.raw, escapeText(items[0]));
  }
  const nothing = { ...wanted, value: null };
  const without = now ? change(xml, packet, nothing) : xml;
  if (items.length === 0) return without;
  const rest = Result.getOrThrow(parseXmp(without));
  return addElement(without, rest, name, listElement(rest, wanted));
}

/** The packet with these values, and all the rest as it was. */
export const setXmp = (
  xml: string,
  values: ReadonlyArray<XmpValue | XmpList>,
): Result.Result<string, XmpDamaged> =>
  values.reduce(
    (before: Result.Result<string, XmpDamaged>, value) =>
      Result.flatMap(before, (text) =>
        Result.flatMap(parseXmp(text), (packet) =>
          Result.try({
            try: () =>
              "list" in value
                ? changeList(text, packet, value)
                : change(text, packet, value),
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
