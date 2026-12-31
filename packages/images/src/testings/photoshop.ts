import { readAll } from "../output/bytes";

/** Reads the layers of `ImageSourceData` as Adobe's specification says. */
export async function readLayers(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let at = 0;
  const skip = (count: number) => (at += count) - count;
  const text = (count: number) =>
    String.fromCharCode(...bytes.subarray(skip(count), at));
  const u8 = () => view.getUint8(skip(1));
  const u16 = () => view.getUint16(skip(2));
  const i16 = () => view.getInt16(skip(2));
  const u32 = () => view.getUint32(skip(4));

  const title = text(36);
  const key = text(8);
  const length = u32();
  const end = at + length;
  const depth = key === "8BIMLr16" ? 16 : 8;
  const records = Array.from({ length: i16() }, () => {
    const [top, left, bottom, right] = [u32(), u32(), u32(), u32()];
    const channels = Array.from({ length: u16() }, () => ({
      id: i16(),
      length: u32(),
    }));
    const blend = text(8);
    const opacity = u8();
    skip(3);
    const extra = u32();
    const extraEnd = at + extra;
    const mask = u32();
    skip(mask);
    skip(u32());
    const nameAt = at;
    const short = text(u8());
    skip((4 - ((at - nameAt) % 4)) % 4);
    const unicode = text(8);
    skip(4);
    const name = Array.from({ length: u32() }, () =>
      String.fromCharCode(u16()),
    ).join("");
    at = extraEnd;
    const size = { width: right - left, height: bottom - top };
    return { channels, blend, opacity, mask, short, unicode, name, ...size };
  });
  const layers = [];
  for (const { channels, ...record } of records) {
    const planes = new Map<number, number[]>();
    for (const { id, length } of channels) {
      const start = at;
      const packing = u16();
      if (packing !== 3) throw new Error(`Packed in another way: ${packing}`);
      const packed = new Uint8Array(bytes.slice(at, start + length));
      at = start + length;
      const raw = await readAll(
        new Blob([packed])
          .stream()
          .pipeThrough(new DecompressionStream("deflate")),
      );
      const values = new DataView(raw.buffer);
      const plane = Array.from({ length: raw.length / (depth / 8) }, (_, i) =>
        depth === 8 ? raw[i]! : values.getUint16(i * 2),
      );
      plane.forEach((value, i) => {
        if (i % record.width === 0) return;
        plane[i] = (plane[i - 1]! + value) % 2 ** depth;
      });
      planes.set(id, plane);
    }
    layers.push({ ...record, planes });
  }
  return {
    title,
    depth,
    layers,
    isWhole: end === bytes.length && end - at < 4,
  };
}
