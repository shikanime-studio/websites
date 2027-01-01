import { Result } from "effect";
import { XmpDamaged } from "../../errors";
import { usualPacket } from "../../usual";

/**
 * Reads the simple values of an XMP packet, which is RDF in XML. A packet comes
 * from a file that anyone may have made, so all of it is checked before any of
 * it is believed: one that is damaged somewhere says nothing.
 */

const Rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const Xmlns = "http://www.w3.org/2000/xmlns/";

/** Tags within tags. Structures of XMP take about ten. */
const Deepest = 64;

/** How much is read as a packet. */
export interface PacketLimits {
  readonly longest?: number;
}

type Names = ReadonlyMap<string, string>;

/** Declared without saying so. */
const KnownNames: Names = new Map([
  ["xml", "http://www.w3.org/XML/1998/namespace"],
  ["xmlns", Xmlns],
]);

/** A part of the text. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

interface Attribute extends Span {
  readonly value: string;
  /** What is between the quotes, as it is written. */
  readonly raw: Span;
}

interface Tag extends Span {
  readonly kind: "open" | "close" | "empty";
  readonly name: string;
  readonly attributes: ReadonlyMap<string, Attribute>;
}

/** Where a value is written: all of it, and what may be written over. */
export interface Written {
  readonly whole: Span;
  /** None for a list, a structure, or an element with nothing in it. */
  readonly raw: Span | null;
  readonly kind: "attribute" | "element";
  readonly value: string;
  /** Of a list, each text in it. */
  readonly items: readonly Item[];
}

/** One text of a list. */
export interface Item {
  readonly value: string;
  /** What may be written over. None for a tag with nothing in it. */
  readonly raw: Span | null;
  /** For who reads none of the languages that the others are in. */
  readonly isDefault: boolean;
}

/** A tag that holds values, with its name as it is written. */
export interface Holder extends Span {
  readonly name: string;
  readonly isEmpty: boolean;
}

export interface XmpPacket {
  /** By their full names. */
  readonly written: ReadonlyMap<string, Written>;
  /** Behind the name of the first tag that can hold a value as an attribute. */
  readonly opening: number | null;
  /** That whole tag, for a value that is an element in it. */
  readonly holder: Holder | null;
  /** The prefixes that hold there. */
  readonly names: ReadonlyMap<string, string>;
  /** Behind the last tag. */
  readonly end: number;
}

export const damaged = (reason: string) => new XmpDamaged({ reason });

const Entities: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);

/** What XML can hold, which is not every character. */
export const isCharacter = (code: number): boolean =>
  code === 0x9 ||
  code === 0xa ||
  code === 0xd ||
  (code >= 0x20 && code <= 0xd7ff) ||
  (code >= 0xe000 && code <= 0xfffd) ||
  (code >= 0x10000 && code <= 0x10ffff);

const NumberPattern = /^#(?:x([\da-f]+)|(\d+))$/i;
const EntityPattern = /&([^;&]{0,16};)?/g;

function characterOf(name: string): string {
  const known = Entities.get(name);
  if (known !== undefined) return known;
  const [, hex, decimal] = NumberPattern.exec(name) ?? [];
  const code = hex ? Number.parseInt(hex, 16) : Number(decimal);
  // An entity that the packet makes up could grow without an end.
  if (!isCharacter(code)) throw damaged(`"&${name}" stands for nothing`);
  return String.fromCodePoint(code);
}

/** What a text means. An `&` always starts something that ends in `;`. */
const unescape = (text: string): string =>
  text.replace(EntityPattern, (_, name: string | undefined) => {
    if (!name) throw damaged('There is a "&" that starts nothing');
    return characterOf(name.slice(0, -1));
  });

/** What is in the text but is no tag, and what ends it. */
const Skipped = [
  ["<!--", "-->"],
  ["<![CDATA[", "]]>"],
  ["<?", "?>"],
] as const;

/** Where a tag ends: a `>` in quotes does not count. */
function endOfTag(xml: string, start: number): number {
  let quote = "";
  for (let at = start + 1; at < xml.length; at++) {
    const char = xml[at]!;
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ">") {
      return at + 1;
    }
  }
  throw damaged("A tag has no end");
}

const NamePattern = /^[\p{L}_][\p{L}\p{N}_.-]*(?::[\p{L}_][\p{L}\p{N}_.-]*)?/u;
const AttributePattern = /\s+([^\s=/"'<>]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;

const nameAt = (text: string): string => {
  const [name] = NamePattern.exec(text) ?? [];
  if (name === undefined) throw damaged('There is a "<" that starts no tag');
  return name;
};

/** `from` is where the text starts in the packet. */
function attributesOf(
  text: string,
  from: number,
): ReadonlyMap<string, Attribute> {
  const attributes = new Map<string, Attribute>();
  AttributePattern.lastIndex = 0;
  let end = 0;
  for (
    let found = AttributePattern.exec(text);
    found;
    found = AttributePattern.exec(text)
  ) {
    const [, name = "", double, single] = found;
    if (nameAt(name) !== name) throw damaged(`"${name}" is no name`);
    if (attributes.has(name)) throw damaged(`"${name}" is said twice`);
    const raw = double ?? single ?? "";
    end = AttributePattern.lastIndex;
    const quote = from + end - 1;
    attributes.set(name, {
      value: unescape(raw),
      raw: { start: quote - raw.length, end: quote },
      ...{ start: from + found.index, end: from + end },
    });
  }
  if (text.slice(end).trim() !== "") throw damaged("A tag can't be read");
  return attributes;
}

function tagAt(xml: string, start: number): Tag {
  const end = endOfTag(xml, start);
  const isClose = xml[start + 1] === "/";
  const isEmpty = !isClose && xml[end - 2] === "/";
  const first = start + (isClose ? 2 : 1);
  const inside = xml.slice(first, end - (isEmpty ? 2 : 1));
  const name = nameAt(inside);
  const attributes = attributesOf(
    inside.slice(name.length),
    first + name.length,
  );
  if (isClose && attributes.size > 0) throw damaged("A tag can't be read");
  const kind = isClose ? "close" : isEmpty ? "empty" : "open";
  return { kind, name, attributes, start, end };
}

/** The tags of a text, in order. */
function* tagsOf(xml: string): Generator<Tag> {
  let at = xml.indexOf("<");
  while (at !== -1) {
    const start = at;
    const skipped = Skipped.find(([opening]) => xml.startsWith(opening, start));
    if (skipped) {
      const [opening, closing] = skipped;
      const end = xml.indexOf(closing, start + opening.length);
      if (end === -1) throw damaged(`"${opening}" has no end`);
      at = xml.indexOf("<", end + closing.length);
      continue;
    }
    const tag = tagAt(xml, start);
    yield tag;
    at = xml.indexOf("<", tag.end);
  }
}

/** The prefixes that hold inside of a tag. */
function namesIn(outer: Names, { attributes }: Tag): Names {
  const names = new Map(outer);
  for (const [key, { value: uri }] of attributes) {
    if (key.startsWith("xmlns:")) names.set(key.slice("xmlns:".length), uri);
    if (key === "xmlns") names.set("", uri);
  }
  return names;
}

/** A name with the address of its namespace: apps may pick other prefixes. */
function fullName(names: Names, name: string): string {
  const colon = name.indexOf(":");
  if (colon === -1) return `${names.get("") ?? ""}${name}`;
  const uri = names.get(name.slice(0, colon));
  if (uri === undefined) throw damaged(`Nothing says what "${name}" is`);
  return `${uri}${name.slice(colon + 1)}`;
}

const AroundPattern = /<!--.*?-->|<\?.*?\?>|[^\s\0]/gs;

/** Around the one tag that holds all others there is room, and what is skipped. */
function isRoom(text: string): boolean {
  for (const [found] of text.matchAll(AroundPattern)) {
    if (found.length === 1) return false;
  }
  return true;
}

interface Around {
  readonly tag: Tag;
  readonly name: string;
  readonly names: Names;
}

type Reading = {
  -readonly [Key in keyof Omit<XmpPacket, "written" | "end">]: XmpPacket[Key];
} & {
  readonly written: Map<string, Written>;
  /** Of the list that is being read. */
  items: readonly Item[];
};

/** Two apps would each go by another one, so nothing is said twice. */
function say({ written }: Reading, name: string, value: Written) {
  if (written.has(name)) throw damaged(`"${name}" is said twice`);
  written.set(name, value);
}

const isDescription = (name: string, outer: Around | undefined) =>
  name === `${Rdf}Description` && outer?.name === `${Rdf}RDF`;

/** Whether what is next in these tags is a value about the file. */
const holdsValues = (around: readonly Around[]) =>
  isDescription(around.at(-1)?.name ?? "", around.at(-2));

/** Whether what is next in these tags is in a list that is such a value. */
const holdsItems = (around: readonly Around[]) =>
  holdsValues(around.slice(0, -2));

/** The attributes of a tag by their full names. */
const namedAttributesOf = ({ tag, names }: Around) =>
  Array.from(
    tag.attributes,
    ([key, attribute]) =>
      // Without a prefix it belongs to its tag, and to no namespace.
      [key.includes(":") ? fullName(names, key) : key, attribute] as const,
  );

/** Keeps where the first description is, which new values are put in. */
function holdIn(reading: Reading, { tag, names }: Around) {
  if (reading.opening !== null) return;
  const { start, end, name, kind } = tag;
  reading.opening = start + 1 + name.length;
  reading.names = names;
  reading.holder = { start, end, name, isEmpty: kind === "empty" };
}

function sayAttributes(
  reading: Reading,
  attributes: ReturnType<typeof namedAttributesOf>,
) {
  for (const [key, { value, raw, start, end }] of attributes) {
    const isProperty = !key.startsWith(Rdf) && !key.startsWith(Xmlns);
    if (!isProperty || !key.includes(":")) continue;
    say(reading, key, {
      ...{ kind: "attribute", value, raw, items: [] },
      whole: { start, end },
    });
  }
}

/** The text between two tags. With a tag inside it is none. */
function textBetween(xml: string, opened: Tag, closed: Tag) {
  const raw = { start: opened.end, end: closed.start };
  const text = xml.slice(raw.start, raw.end);
  return text.includes("<")
    ? { raw: null, value: "" }
    : { raw, value: unescape(text.trim()) };
}

const isDefault = ({ attributes }: Tag): boolean =>
  attributes.get("xml:lang")?.value === "x-default";

/** Keeps a text of a list, which is said of the file once the list ends. */
function keepItem(
  reading: Reading,
  { name, tag }: Around,
  text: Pick<Item, "raw" | "value">,
) {
  if (name !== `${Rdf}li`) return;
  reading.items = [...reading.items, { ...text, isDefault: isDefault(tag) }];
}

function readOpening(reading: Reading, around: Around[], tag: Tag) {
  const outer = around.at(-1);
  const names = namesIn(outer?.names ?? KnownNames, tag);
  const opened: Around = { tag, name: fullName(names, tag.name), names };
  const attributes = namedAttributesOf(opened);
  if (isDescription(opened.name, outer)) {
    holdIn(reading, opened);
    sayAttributes(reading, attributes);
  }
  if (tag.kind === "empty") {
    const { start, end } = tag;
    const nothing = { raw: null, value: "" } as const;
    if (holdsItems(around)) keepItem(reading, opened, nothing);
    if (holdsValues(around)) {
      say(reading, opened.name, {
        ...{ ...nothing, kind: "element", items: [] },
        whole: { start, end },
      });
    }
    return;
  }
  if (around.length === Deepest) throw damaged("It is too deep");
  around.push(opened);
}

function readClosing(
  reading: Reading,
  around: Around[],
  xml: string,
  tag: Tag,
) {
  const opened = around.pop();
  if (opened?.tag.name !== tag.name) {
    throw damaged(`"${tag.name}" ends where it did not start`);
  }
  if (holdsItems(around)) {
    keepItem(reading, opened, textBetween(xml, opened.tag, tag));
  }
  if (!holdsValues(around)) return;
  say(reading, opened.name, {
    ...{ kind: "element", items: reading.items },
    ...textBetween(xml, opened.tag, tag),
    whole: { start: opened.tag.start, end: tag.end },
  });
  reading.items = [];
}

function read(
  xml: string,
  { longest = usualPacket }: PacketLimits = {},
): XmpPacket {
  if (xml.length > longest) throw damaged("It is too long");
  const reading: Reading = {
    ...{ written: new Map(), opening: null },
    ...{ holder: null, names: KnownNames, items: [] },
  };
  /** The tags around, from the outside. */
  const around: Around[] = [];
  let first: number | undefined;
  let last = 0;
  for (const tag of tagsOf(xml)) {
    last = tag.end;
    if (tag.kind === "close") {
      readClosing(reading, around, xml, tag);
      continue;
    }
    if (around.length === 0 && first !== undefined) {
      throw damaged("It ends more than once");
    }
    first ??= tag.start;
    readOpening(reading, around, tag);
  }
  if (around.length > 0) throw damaged("It ends too early");
  if (first === undefined) throw damaged("There is nothing in it");
  const outside = xml.slice(0, first) + xml.slice(last);
  if (!isRoom(outside)) throw damaged("There is text around it");
  const { written, opening, holder, names } = reading;
  return { written, opening, holder, names, end: last };
}

/** All that is needed to change a packet without writing it anew. */
export const parseXmp = (
  xml: string,
  limits?: PacketLimits,
): Result.Result<XmpPacket, XmpDamaged> =>
  Result.try({
    try: () => read(xml, limits),
    catch: (cause) =>
      cause instanceof XmpDamaged ? cause : damaged(String(cause)),
  });

/**
 * The values about the file itself, by their full names. An app writes one as an
 * attribute or as an element, and both mean the same. A list or a structure is
 * there with an empty value.
 */
export const readXmp = (
  xml: string,
): Result.Result<ReadonlyMap<string, string>, XmpDamaged> =>
  Result.map(
    parseXmp(xml),
    ({ written }) =>
      new Map(Array.from(written, ([name, { value }]) => [name, value])),
  );

/**
 * The text of a packet, which can only be UTF-8 in a photo. A mark at its start
 * stays, so that it is there again when the text is written.
 */
export const decodeXmp = (
  bytes: Uint8Array,
): Result.Result<string, XmpDamaged> =>
  Result.try({
    try: () =>
      new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes),
    catch: () => damaged("It is no text"),
  });
