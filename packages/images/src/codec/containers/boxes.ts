import type { Bytes } from "../../output/bytes";
import { concat, latin, u32 } from "../../output/bytes";
import { damaged, nameAt, viewOf } from "./container";

/** HEIC, HEIF and AVIF are boxes in boxes, each with its length and its name. */

export interface Box {
  readonly name: string;
  readonly start: number;
  /** Where what is in it starts. */
  readonly inside: number;
  readonly end: number;
}

const HeaderSize = 8;
/** A length of 1 says that the real one comes behind the name. */
const LongHeaderSize = 16;

/** The boxes between two places, which must be full of them. */
export function boxesIn(
  file: Uint8Array,
  from: number,
  to: number,
): readonly Box[] {
  const view = viewOf(file);
  const boxes: Box[] = [];
  let start = from;
  while (start < to) {
    if (start + HeaderSize > to) throw damaged("A box is cut short");
    const short = view.getUint32(start);
    const isLong = short === 1 && start + LongHeaderSize <= to;
    const size = isLong ? Number(view.getBigUint64(start + 8)) : short;
    const inside = start + (isLong ? LongHeaderSize : HeaderSize);
    const end = start + size;
    // One of no length goes on to the end, where nothing could be added.
    if (end < inside || end > to) throw damaged("A box has a wrong length");
    boxes.push({ name: nameAt(file, start + 4), start, inside, end });
    start = end;
  }
  return boxes;
}

export const writeBox = (
  name: string,
  ...body: readonly Uint8Array[]
): Bytes => {
  const inside = concat(...body);
  return concat(u32(inside.length + HeaderSize), latin(name), inside);
};
