import type { Bytes } from "../../output/bytes";
import type { Box } from "./boxes";
import { concat, u16, u32 } from "../../output/bytes";
import { boxesIn } from "./boxes";
import { damaged, nameAt, viewOf } from "./container";

/** What is in a HEIF: pictures and notes, each an item with a number. */

export interface Item {
  readonly id: number;
  /** Four letters, such as `hvc1` for a picture. */
  readonly kind: string;
  /** For `mime`, what it is. Nothing for one that is packed. */
  readonly type: string | null;
}

export interface Part {
  readonly at: number;
  readonly length: number;
}

/** Where an item is. */
export interface Place {
  readonly id: number;
  /** From the start of the file, of the box `idat`, or of another item. */
  readonly from: "file" | "box" | "item";
  readonly parts: readonly Part[];
}

/** A version of one byte, and three of flags. */
export const VersionSize = 4;

/** Reads numbers one after the other. */
function numbersFrom(file: Uint8Array, { inside, end }: Box) {
  const view = viewOf(file.subarray(0, end));
  let at = inside;
  return (size: number): number => {
    const from = at;
    at += size;
    switch (size) {
      case 0:
        return 0;
      case 1:
        return view.getUint8(from);
      case 2:
        return view.getUint16(from);
      case 4:
        return view.getUint32(from);
      case 8:
        return Number(view.getBigUint64(from));
      default:
        throw damaged("A number has an odd length");
    }
  };
}

/** A text up to its end mark, and where the next thing starts. */
function textAt(file: Uint8Array, at: number, end: number) {
  const mark = file.subarray(at, end).indexOf(0);
  const to = mark < 0 ? end : at + mark;
  return {
    text: String.fromCharCode(...file.subarray(at, to)),
    next: Math.min(end, to + 1),
  };
}

function itemIn(file: Uint8Array, box: Box): Item {
  const next = numbersFrom(file, box);
  const version = next(1);
  next(1);
  next(2);
  if (version !== 2 && version !== 3) throw damaged("An item is too old");
  const idSize = version === 2 ? 2 : 4;
  const id = next(idSize);
  next(2);
  const kindAt = box.inside + VersionSize + idSize + 2;
  const kind = nameAt(file, kindAt);
  if (kind !== "mime") return { id, kind, type: null };
  const name = textAt(file, kindAt + 4, box.end);
  const type = textAt(file, name.next, box.end);
  const packing = textAt(file, type.next, box.end);
  return { id, kind, type: packing.text === "" ? type.text : null };
}

/** The list `iinf`. */
export function readItems(file: Uint8Array, box: Box): readonly Item[] {
  const version = file[box.inside];
  const from = box.inside + VersionSize + (version === 0 ? 2 : 4);
  return boxesIn(file, from, box.end).map((item) => itemIn(file, item));
}

const Origins = ["file", "box", "item"] as const;

/** The list `iloc`. */
export function readPlaces(file: Uint8Array, box: Box): readonly Place[] {
  const next = numbersFrom(file, box);
  const version = next(1);
  next(1);
  next(2);
  if (version > 2) throw damaged("Its list of places is too new");
  const sizes = next(2);
  const sizeAt = (shift: number) => (sizes >> shift) & 0xf;
  const idSize = version === 2 ? 4 : 2;
  const count = next(idSize);
  return Array.from({ length: count }, (): Place => {
    const id = next(idSize);
    const from = Origins[version === 0 ? 0 : next(2) & 0xf];
    if (!from || next(2) !== 0) throw damaged("An item is in another file");
    const base = next(sizeAt(4));
    const parts = Array.from({ length: next(2) }, (): Part => {
      next(version === 0 ? 0 : sizeAt(0));
      return { at: base + next(sizeAt(12)), length: next(sizeAt(8)) };
    });
    return { id, from, parts };
  });
}

/** Numbers of four bytes for places and lengths, and none for what adds up. */
const Sizes = 0x4400;

/** The same list with all its numbers in four bytes. */
export function writePlaces(places: readonly Place[]): Bytes {
  const version = places.some(({ id }) => id > 0xffff)
    ? 2
    : places.some(({ from }) => from !== "file")
      ? 1
      : 0;
  const number = version === 2 ? u32 : u16;
  return concat(
    ...[u32(version << 24), u16(Sizes), number(places.length)],
    ...places.flatMap(({ id, from, parts }) => [
      number(id),
      ...(version === 0 ? [] : [u16(Origins.indexOf(from))]),
      u16(0, parts.length),
      ...parts.map(({ at, length }) => u32(at, length)),
    ]),
  );
}
