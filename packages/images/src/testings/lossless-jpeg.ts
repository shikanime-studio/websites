import type { LosslessJpeg } from "../codec/sensor/lossless-jpeg";
import { BitWriter } from "./bits";

/** Differences take 0 to 16 bits. All of these have a code of this length. */
const Sizes = 17;
const CodeLength = 5;

const segment = (marker: number, body: readonly number[]) => [
  ...[0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff],
  ...body,
];

/** Writes a JPEG like those that cameras keep sensor data in. */
export function buildLosslessJpeg(
  { width, height, components, values }: LosslessJpeg,
  bits: number,
): Uint8Array {
  const scan = new BitWriter();
  const stride = width * components;
  values.forEach((value, at) => {
    const column = at % stride;
    let before = 2 ** (bits - 1);
    if (column >= components) before = values[at - components]!;
    else if (at >= stride) before = values[at - stride]!;
    // From one end of the range to the other goes the short way around.
    const off = ((value - before + 0x18000) % 0x10000) - 0x8000;
    const size = off === -0x8000 ? 16 : 32 - Math.clz32(Math.abs(off));
    scan.put(size, CodeLength);
    if (size < 16) scan.put(off < 0 ? off + 2 ** size - 1 : off, size);
  });
  const ids = Array.from({ length: components }, (_, i) => i);
  return Uint8Array.from([
    ...[0xff, 0xd8],
    ...segment(0xc4, [
      ...[0, ...Array.from({ length: 16 }, (_, i) => (i === 4 ? Sizes : 0))],
      ...Array.from({ length: Sizes }, (_, size) => size),
    ]),
    ...segment(0xc3, [
      ...[bits, height >> 8, height & 0xff, width >> 8, width & 0xff],
      ...[components, ...ids.flatMap((id) => [id, 0x11, 0])],
    ]),
    ...segment(0xda, [components, ...ids.flatMap((id) => [id, 0]), 1, 0, 0]),
    // A byte of ones is followed by zeros, or it would be a marker.
    ...[...scan.finish("1")].flatMap((byte) =>
      byte === 0xff ? [byte, 0] : [byte],
    ),
    ...[0xff, 0xd9],
  ]);
}
