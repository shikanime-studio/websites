import type { Version } from "./versions";
import { correctionOf } from "./correction";
import { lengthBits, roomOf } from "./versions";

/** Says that bytes of text follow. */
const TextMode = 0b0100;

/** What fills the room that is left, in turns. */
const Filling = [0xec, 0x11] as const;

export const bitsOf = (value: number, count: number): number[] =>
  Array.from({ length: count }, (_, at) => (value >>> (count - 1 - at)) & 1);

const byteOf = (bits: readonly number[]): number =>
  bits.reduce((byte, bit) => (byte << 1) | bit, 0);

/** The text with its length before it, as long as the version has room for. */
function filled(text: Uint8Array, version: Version): number[] {
  const bits = [
    ...bitsOf(TextMode, 4),
    ...bitsOf(text.length, lengthBits(version)),
    ...[...text].flatMap((byte) => bitsOf(byte, 8)),
    // Says that the text ends here. There is always room for it.
    ...bitsOf(0, 4),
  ];
  const bytes = Array.from({ length: Math.ceil(bits.length / 8) }, (_, at) =>
    byteOf(bitsOf(0, 8).map((none, bit) => bits[at * 8 + bit] ?? none)),
  );
  const left = Math.max(0, roomOf(version) - bytes.length);
  const filling = Array.from(
    { length: left },
    (_, at) => Filling[at % 2 === 0 ? 0 : 1],
  );
  return [...bytes, ...filling].slice(0, roomOf(version));
}

/** Split into blocks, of which the last ones may be a byte longer. */
function blocksOf(data: readonly number[], count: number): number[][] {
  const short = Math.floor(data.length / count);
  const longer = data.length % count;
  let from = 0;
  return Array.from({ length: count }, (_, at) => {
    const length = short + (at >= count - longer ? 1 : 0);
    from += length;
    return data.slice(from - length, from);
  });
}

/** The first of each, then the second of each, and so on. */
const inTurns = (blocks: readonly number[][]): number[] =>
  Array.from(
    { length: Math.max(...blocks.map(({ length }) => length)) },
    (_, at) => blocks.flatMap((block) => block.slice(at, at + 1)),
  ).flat();

/** Every byte of the code, in the order in which they are drawn. */
export function bytesOf(text: Uint8Array, version: Version): number[] {
  const blocks = blocksOf(filled(text, version), version.blocks);
  return [
    ...inTurns(blocks),
    ...inTurns(blocks.map((data) => correctionOf(data, version.correction))),
  ];
}
