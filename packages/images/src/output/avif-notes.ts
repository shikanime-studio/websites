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
function movePlaces(body: Bytes, by: number, added: Uint8Array | null): Bytes {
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
  if (!added) return moved;
  movedView.setUint16(VersionSize + 2, count + 1);
  return concat(moved, added);
}

const addItem = (body: Bytes, item: Bytes): Bytes => {
  const count = viewOf(body).getUint16(VersionSize);
  return concat(
    body.subarray(0, VersionSize),
    u16(count + 1),
    body.subarray(VersionSize + 2),
    item,
  );
};

export function withAvifNotes(
  avif: Bytes,
  codes: ColorCodes,
  exif: Uint8Array | null,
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
  const id = countOf("iinf") + 1;
  // How far the TIFF is from here, then the TIFF.
  const data = exif && concat(u32(0), exif);
  const about = concat(u16(id, 1, picture));

  /** All before the pictures, when they move by so much. */
  const metaMoved = (by: number): Bytes => {
    const place =
      data &&
      concat(u16(id, 0, 1), u32(avif.length + by + HeaderSize, data.length));
    let changed = change(items, "iprp", (body) => withColors(body, codes));
    changed = change(changed, "iloc", (body) => movePlaces(body, by, place));
    if (data) {
      const entry = writeBox(
        "infe",
        u32(0x02000001),
        u16(id, 0),
        latin("Exif\0"),
      );
      changed = change(changed, "iinf", (body) => addItem(body, entry));
      const link = writeBox("cdsc", about);
      const hasLinks = changed.some(({ name }) => name === "iref");
      changed = hasLinks
        ? change(changed, "iref", (body) => concat(body, link))
        : [...changed, { name: "iref", body: concat(u32(0), link) }];
    }
    return concat(meta.body.subarray(0, VersionSize), writeBoxes(changed));
  };
  const by = metaMoved(0).length - meta.body.length;
  return concat(
    writeBoxes(change(boxes, "meta", () => metaMoved(by))),
    ...(data ? [writeBox("mdat", data)] : []),
  );
}
