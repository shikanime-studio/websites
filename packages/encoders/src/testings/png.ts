import { Buffer } from "node:buffer";
import { inflateSync } from "node:zlib";

const nearest = (left: number, up: number, corner: number): number => {
  const guess = left + up - corner;
  const [a, b, c] = [left, up, corner].map((it) => Math.abs(guess - it)) as [
    ...[number, number, number],
  ];
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
};

/** Reads a PNG as the standard says, to look at what was written. */
export function readPng(bytes: Uint8Array) {
  const file = Buffer.from(bytes);
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  const depth = file[24]!;
  const size = depth / 8;
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[file[25]!]!;
  /** What is in the last one of each name. */
  const chunks = new Map<string, Uint8Array>();
  const packed: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    const name = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    chunks.set(name, new Uint8Array(body));
    if (name === "IDAT") packed.push(body);
    at += length + 12;
  }
  const data = inflateSync(Buffer.concat(packed));
  const step = channels * size;
  const rowBytes = width * step;
  const rows = Buffer.alloc(rowBytes * height);
  for (let row = 0; row < height; row++) {
    const filter = data[row * (rowBytes + 1)]!;
    for (let i = 0; i < rowBytes; i++) {
      const at = row * rowBytes + i;
      const left = i < step ? 0 : rows[at - step]!;
      const up = row === 0 ? 0 : rows[at - rowBytes]!;
      const corner = i < step || row === 0 ? 0 : rows[at - rowBytes - step]!;
      const guess = [
        ...[0, left, up, (left + up) >> 1],
        nearest(left, up, corner),
      ][filter]!;
      rows[at] = data[row * (rowBytes + 1) + 1 + i]! + guess;
    }
  }
  /** From 0 to 65535, whatever the depth. */
  const values = Array.from({ length: rows.length / size }, (_, i) =>
    size === 1 ? rows[i]! * 257 : rows.readUInt16BE(i * 2),
  );
  const all = new Uint8Array(rows);
  return { width, height, depth, channels, chunks, bytes: all, values };
}
