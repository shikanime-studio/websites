import type { Bytes } from "./bytes";
import { concat, latin, u32 } from "./bytes";

/** The parts that a PNG is made of. */

const CrcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return crc;
});

/** The checksum so far, with more bytes. It starts and ends inverted. */
export function crcWith(crc: number, bytes: Uint8Array): number {
  let next = crc;
  for (let i = 0; i < bytes.length; i++) {
    next = CrcTable[(next ^ bytes[i]!) & 0xff]! ^ (next >>> 8);
  }
  return next;
}

/** A part of a PNG: its length, its name, what is in it, and a checksum. */
export const pngChunk = (
  name: string,
  ...parts: readonly Uint8Array[]
): Bytes => {
  const body = concat(latin(name), ...parts);
  return concat(u32(body.length - 4), body, u32(~crcWith(-1, body) >>> 0));
};
