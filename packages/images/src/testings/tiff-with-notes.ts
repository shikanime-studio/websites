/** The smallest TIFF with a packet of XMP in it, or with another entry. */

export interface PacketEntry {
  readonly tag?: number;
  readonly type?: number;
  readonly count?: number;
  readonly value?: number;
}

const [HeaderLength, EntryLength] = [8, 12] as const;

export function tiffWith(
  packet: Uint8Array,
  { isLittle = false, ...entry }: PacketEntry & { isLittle?: boolean } = {},
): Uint8Array<ArrayBuffer> {
  const start = HeaderLength + packet.length;
  const bytes = new Uint8Array(start + 2 + EntryLength + 4);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, isLittle ? 0x4949 : 0x4d4d);
  view.setUint16(2, 42, isLittle);
  view.setUint32(4, start, isLittle);
  bytes.set(packet, HeaderLength);
  view.setUint16(start, 1, isLittle);
  view.setUint16(start + 2, entry.tag ?? 700, isLittle);
  view.setUint16(start + 4, entry.type ?? 1, isLittle);
  view.setUint32(start + 6, entry.count ?? packet.length, isLittle);
  view.setUint32(start + 10, entry.value ?? HeaderLength, isLittle);
  return bytes;
}
