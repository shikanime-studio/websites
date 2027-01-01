import type { Bytes } from "../../output/bytes";
import type { Box } from "./boxes";
import type { Container } from "./container";
import type { Item, Part, Place } from "./heif-items";
import { Bytes as Some } from "@shikanime-studio/std";
import { concat, latin, u16, u32 } from "../../output/bytes";
import { boxesIn, writeBox } from "./boxes";
import { damaged, onlyOne, viewOf, withoutPrefix } from "./container";
import { readItems, readPlaces, VersionSize, writePlaces } from "./heif-items";

/**
 * HEIC, HEIF and AVIF keep notes as items next to the picture. One that is too
 * long for its place goes to the end of the file, and the list of places, which
 * comes before the picture, tells where all is then.
 */

interface Opened {
  readonly file: Uint8Array;
  readonly meta: Box;
  readonly lists: readonly Box[];
  readonly items: readonly Item[];
  readonly places: readonly Place[];
}

/** Of a film, whose parts are listed in other ways too. */
const Films = new Set(["moov", "moof"]);
/** Numbers of places have four bytes. */
const Longest = 2 ** 32 - 1;
const XmpType = "application/rdf+xml";

function listOf(lists: readonly Box[], name: string): Box {
  const list = lists.find((box) => box.name === name);
  if (!list) throw damaged(`It has no ${name}`);
  return list;
}

function open(file: Uint8Array): Opened {
  const boxes = boxesIn(file, 0, file.length);
  if (boxes[0]?.name !== "ftyp") throw damaged("It does not start like a HEIF");
  if (boxes.some(({ name }) => Films.has(name))) throw damaged("It is a film");
  const meta = onlyOne(
    boxes.filter(({ name }) => name === "meta"),
    "its lists",
  );
  if (!meta) throw damaged("It does not say what is in it");
  const lists = boxesIn(file, meta.inside + VersionSize, meta.end);
  return {
    ...{ file, meta, lists },
    items: readItems(file, listOf(lists, "iinf")),
    places: readPlaces(file, listOf(lists, "iloc")),
  };
}

/** Where the parts of an item are, from the start of the file. */
function rangesOf({ file, lists, places }: Opened, id: number) {
  const place = onlyOne(
    places.filter((one) => one.id === id),
    "the place of an item",
  );
  if (!place) return [];
  if (place.from === "item") throw damaged("An item is a part of another");
  const [origin, end] =
    place.from === "file"
      ? [0, file.length]
      : [listOf(lists, "idat").inside, listOf(lists, "idat").end];
  return place.parts.map(({ at, length }): Part => {
    // No length means all there is, which would then be more.
    if (length === 0 || origin + at + length > end) {
      throw damaged("An item leads out of the file");
    }
    return { at: origin + at, length };
  });
}

const dataOf = (opened: Opened, id: number): Uint8Array =>
  concat(
    ...rangesOf(opened, id).map(({ at, length }) =>
      opened.file.subarray(at, at + length),
    ),
  );

type Kind = "exif" | "xmp";

const isOf: Readonly<Record<Kind, (item: Item) => boolean>> = {
  exif: ({ kind }) => kind === "Exif",
  xmp: ({ type }) => type === XmpType,
};

const noteIn = ({ items }: Opened, kind: Kind): Item | undefined =>
  onlyOne(items.filter(isOf[kind]), kind);

/** In front of EXIF, a number says how far away it starts. */
function splitExif(data: Uint8Array) {
  if (data.length < 4) throw damaged("Its EXIF has no start");
  const from = 4 + viewOf(data).getUint32(0);
  if (from > data.length) throw damaged("Its EXIF leads out of it");
  const exif = withoutPrefix(data.subarray(from));
  const start = data.length - exif.length;
  return { before: data.subarray(0, start), exif };
}

interface Note {
  readonly kind: Kind;
  readonly item: Item | undefined;
  readonly data: Uint8Array;
}

const Infos: Readonly<Record<Kind, string>> = {
  exif: "Exif\0",
  xmp: `mime\0${XmpType}\0`,
};
/** An item that no one shows as a picture, in the second version of this. */
const HiddenInfo = 0x02000001;

interface Moved extends Note {
  readonly id: number;
}

/** The number of the picture that the file is about. */
function pictureOf({ file, lists }: Opened): number {
  const { inside } = listOf(lists, "pitm");
  const at = inside + VersionSize;
  const view = viewOf(file);
  return file[inside] === 0 ? view.getUint16(at) : view.getUint32(at);
}

/** Lists of what is in the file, with what is new in it. */
function listsWith(opened: Opened, moved: readonly Moved[], places: Bytes) {
  const { file, lists } = opened;
  const added = moved.filter(({ item }) => !item);
  const picture = pictureOf(opened);
  const links = (version: number | undefined) => {
    const number = version === 0 || version === undefined ? u16 : u32;
    return added.map(({ id }) =>
      writeBox("cdsc", number(id), u16(1), number(picture)),
    );
  };
  const infos = added.map(({ id, kind }) =>
    writeBox("infe", u32(HiddenInfo), u16(id, 0), latin(Infos[kind])),
  );
  const rewritten = lists.map(({ name, start, inside, end }) => {
    const body = file.subarray(inside, end);
    if (name === "iloc") return writeBox(name, places);
    if (added.length === 0) return file.subarray(start, end);
    if (name === "iref") return writeBox(name, body, ...links(body[0]));
    if (name !== "iinf") return file.subarray(start, end);
    const [isShort, view] = [body[0] === 0, viewOf(body)];
    const count = isShort
      ? view.getUint16(VersionSize)
      : view.getUint32(VersionSize);
    const rest = body.subarray(VersionSize + (isShort ? 2 : 4));
    return writeBox(
      ...([name, body.subarray(0, VersionSize)] as const),
      ...[(isShort ? u16 : u32)(count + added.length), rest, ...infos],
    );
  });
  const isLinked = lists.some(({ name }) => name === "iref");
  return added.length > 0 && !isLinked
    ? [...rewritten, writeBox("iref", u32(0), ...links(0))]
    : rewritten;
}

/** Puts notes behind all there is. The picture moves with its list. */
function atTheEnd(opened: Opened, moved: readonly Moved[]): Bytes {
  const { file, meta, places } = opened;
  const ids = new Set(moved.map(({ id }) => id));
  const metaWith = (shift: number): Bytes => {
    const shifted = places
      .filter(({ id }) => !ids.has(id))
      .map((place) => ({
        ...place,
        parts: place.parts.map(({ at, length }) => ({
          at: at + (place.from === "file" && at >= meta.end ? shift : 0),
          length,
        })),
      }));
    // Behind the length and the name of the box that they are in.
    let at = file.length + shift + 8;
    const added = moved.map(({ id, data }): Place => {
      const part = { at, length: data.length };
      at += data.length;
      return { id, from: "file", parts: [part] };
    });
    if (at > Longest) throw damaged("It is too long");
    const all = listsWith(opened, moved, writePlaces([...shifted, ...added]));
    const flags = file.subarray(meta.inside, meta.inside + VersionSize);
    return writeBox("meta", flags, ...all);
  };
  // How long the lists are does not depend on what they say.
  const shift = metaWith(0).length - (meta.end - meta.start);
  return concat(
    ...[file.subarray(0, meta.start), metaWith(shift)],
    file.subarray(meta.end),
    writeBox("mdat", ...moved.map(({ data }) => data)),
  );
}

/** That all but the notes is the same, and where its list says. */
function checkOthers(before: Opened, after: Opened) {
  const isNote = (item: Item) => isOf.exif(item) || isOf.xmp(item);
  const isRight = before.items
    .filter((item) => !isNote(item))
    .every(({ id }) => Some.isSame(dataOf(before, id), dataOf(after, id)));
  if (!isRight) throw damaged("Its notes lie over its picture");
}

/** Nothing is left of an old note, also where a new one is elsewhere. */
function overOld(body: Uint8Array, opened: Opened, notes: readonly Note[]) {
  return notes.filter(({ item, data }) => {
    const ranges = item ? rangesOf(opened, item.id) : [];
    for (const { at, length } of ranges) body.fill(0, at, at + length);
    const [place, ...others] = ranges;
    const isRoom = place && others.length === 0 && data.length <= place.length;
    if (isRoom) body.set(data, place.at);
    return !isRoom;
  });
}

export const heif: Container = {
  read(file) {
    const opened = open(file);
    const [exif, xmp] = [noteIn(opened, "exif"), noteIn(opened, "xmp")];
    return {
      exif: exif ? splitExif(dataOf(opened, exif.id)).exif : null,
      xmp: xmp ? dataOf(opened, xmp.id) : null,
    };
  },
  put(file, { exif, xmp }) {
    const before = open(file);
    const old = noteIn(before, "exif");
    const start = old ? splitExif(dataOf(before, old.id)).before : u32(0);
    const notes: Note[] = [
      ...(exif
        ? [{ kind: "exif" as const, item: old, data: concat(start, exif) }]
        : []),
      ...(xmp
        ? [{ kind: "xmp" as const, item: noteIn(before, "xmp"), data: xmp }]
        : []),
    ];
    const body = new Uint8Array(file);
    const last = Math.max(0, ...before.items.map(({ id }) => id));
    if (last + notes.length > 0xffff) throw damaged("It has too many items");
    const moved = overOld(body, before, notes).map((note, i) => ({
      ...note,
      id: note.item?.id ?? last + 1 + i,
    }));
    const after =
      moved.length > 0 ? atTheEnd({ ...before, file: body }, moved) : body;
    checkOthers(before, open(after));
    return after;
  },
};
