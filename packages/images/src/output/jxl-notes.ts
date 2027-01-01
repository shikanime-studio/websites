import type { Bytes } from "./bytes";
import { concat, latin, u32 } from "./bytes";

/** How a JPEG XL starts that has boxes, and not only a picture. */
const Boxes = Uint8Array.of(
  ...[0, 0, 0, 12, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a],
);

/** Puts a packet of XMP behind the picture, as the last box. */
export function withJxlPacket(file: Uint8Array, packet: Uint8Array): Bytes {
  if (!Boxes.every((byte, i) => file[i] === byte)) {
    throw new RangeError("This JPEG XL has no room for notes");
  }
  return concat(file, u32(packet.length + 8), latin("xml "), packet);
}
