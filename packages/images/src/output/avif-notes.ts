import type { Bytes } from "./bytes";
import { concat, latin, u16, u32 } from "./bytes";

/**
 * Says in an AVIF what its colors are and how it was taken, which its encoder
 * leaves out. An AVIF is boxes in boxes, each with its length and name. The
 * picture is in the last one, and is not touched.
 */

interface Box {
  readonly name: string;
  readonly body: Bytes;
}

const HeaderSize = 8;

const nameAt = (bytes: Bytes, at: number): string =>
  String.fromCharCode(...bytes.subarray(at, at + 4));

const viewOf = (bytes: Bytes) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function readBoxes(bytes: Bytes, start = 0): Box[] {
  const view = viewOf(bytes);
  const boxes: Box[] = [];
  for (let at = start; at < bytes.length;) {
    const size = view.getUint32(at);
    if (size < HeaderSize || at + size > bytes.length) {
      throw new RangeError("This is not an AVIF that can be read");
    }
    const body = bytes.subarray(at + HeaderSize, at + size);
    boxes.push({ name: nameAt(bytes, at + 4), body });
    at += size;
  }
  return boxes;
}

const writeBox = (name: string, ...body: readonly Uint8Array[]): Bytes => {
  const inside = concat(...body);
  return concat(u32(inside.length + HeaderSize), latin(name), inside);
};

const writeBoxes = (boxes: readonly Box[]): Bytes =>
  concat(...boxes.map(({ name, body }) => writeBox(name, body)));

/** `change` answers with the new body of the boxes of that name. */
const change = (
  boxes: readonly Box[],
  name: string,
  to: (body: Bytes) => Bytes,
): Box[] =>
  boxes.map((box) => (box.name === name ? { name, body: to(box.body) } : box));

/** The numbers that ITU-T H.273 gives to primaries and curves. */
export type ColorCodes = readonly [primaries: number, curve: number];

const withColors = (properties: Bytes, codes: ColorCodes): Bytes =>
  writeBoxes(
    change(readBoxes(properties), "ipco", (all) =>
      writeBoxes(
        change(readBoxes(all), "colr", (body) =>
          // Its kind, the two numbers, and how brightness and color are apart.
          nameAt(body, 0) === "nclx"
            ? concat(body.subarray(0, 4), u16(...codes), body.subarray(8))
            : body,
        ),
      ),
    ),
  );

/** Of a box with a version: the version and the flags. */
const VersionSize = 4;
/** An entry of the list of places, with one place in it. */
const PlaceSize = 14;

/** The list of what is where in the file, as the encoder writes it. */
function movePlaces(body: Bytes, by: number, added: readonly Bytes[]): Bytes {
  const view = viewOf(body);
  const count = view.getUint16(VersionSize + 2);
  const isKnown =
    view.getUint32(0) === 0 &&
    view.getUint16(VersionSize) === 0x4400 &&
    body.length === VersionSize + 4 + count * PlaceSize;
  if (!isKnown) throw new RangeError("This AVIF was not written by libavif");
  const moved = new Uint8Array(body);
  const movedView = viewOf(moved);
  for (let i = 0; i < count; i++) {
    const at = VersionSize + 4 + i * PlaceSize + 6;
    movedView.setUint32(at, view.getUint32(at) + by);
  }
  movedView.setUint16(VersionSize + 2, count + added.length);
  return concat(moved, ...added);
}

const addItems = (body: Bytes, items: readonly Bytes[]): Bytes =>
  concat(
    body.subarray(0, VersionSize),
    u16(viewOf(body).getUint16(VersionSize) + items.length),
    body.subarray(VersionSize + 2),
    ...items,
  );

/** What is said of the picture, as a part of the file by itself. */
interface Note {
  /** Its type, its name, which is none, and for XMP what kind of text it is. */
  readonly type: string;
  readonly data: Bytes;
}

const notesOf = ({ exif, packet }: AvifNotes): readonly Note[] => [
  // How far the TIFF is from here, then the TIFF.
  ...(exif ? [{ type: "Exif\0", data: concat(u32(0), exif) }] : []),
  ...(packet
    ? [{ type: "mime\0application/rdf+xml\0", data: concat(packet) }]
    : []),
];

/** Adds links to a list of them, or begins one. */
const withLinks = (boxes: readonly Box[], links: readonly Bytes[]): Box[] => {
  if (links.length === 0) return [...boxes];
  return boxes.some(({ name }) => name === "iref")
    ? change(boxes, "iref", (body) => concat(body, ...links))
    : [...boxes, { name: "iref", body: concat(u32(0), ...links) }];
};

export interface AvifNotes {
  readonly exif: Uint8Array | null;
  /** A packet of XMP. */
  readonly packet?: Uint8Array | undefined;
}

export function withAvifNotes(
  avif: Bytes,
  codes: ColorCodes,
  about: AvifNotes,
): Bytes {
  const boxes = readBoxes(avif);
  const meta = boxes.find(({ name }) => name === "meta");
  if (!meta) throw new RangeError("This AVIF does not say what is in it");
  const items = readBoxes(meta.body, VersionSize);
  const countOf = (name: string) => {
    const body = items.find((item) => item.name === name)?.body;
    return body ? viewOf(body).getUint16(VersionSize) : 0;
  };
  const picture = countOf("pitm");
  const notes = notesOf(about);
  const ids = notes.map((_, i) => countOf("iinf") + 1 + i);
  const entries = notes.map(({ type }, i) =>
    writeBox("infe", u32(0x02000001), u16(ids[i]!, 0), latin(type)),
  );
  const links = ids.map((id) => writeBox("cdsc", u16(id, 1, picture)));

  /** All before the pictures, when they move by so much. */
  const metaMoved = (by: number): Bytes => {
    let next = avif.length + by + HeaderSize;
    const places = notes.map(({ data }, i) => {
      const at = next;
      next += data.length;
      return concat(u16(ids[i]!, 0, 1), u32(at, data.length));
    });
    let changed = change(items, "iprp", (body) => withColors(body, codes));
    changed = change(changed, "iloc", (body) => movePlaces(body, by, places));
    changed = change(changed, "iinf", (body) => addItems(body, entries));
    return concat(
      meta.body.subarray(0, VersionSize),
      writeBoxes(withLinks(changed, links)),
    );
  };
  const by = metaMoved(0).length - meta.body.length;
  return concat(
    writeBoxes(change(boxes, "meta", () => metaMoved(by))),
    ...(notes.length > 0
      ? [writeBox("mdat", ...notes.map(({ data }) => data))]
      : []),
  );
}
