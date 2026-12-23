import type { Analysis } from "./analysis";
import type { Plan, Relocated } from "./mutate";
import type { ByteStore } from "./store";
import { decodeField, Mutation, plan } from "./mutate";
import { moveBytes, readExactly, writeExactly } from "./store";

/** A half-open range of bytes, `[start, end)`. */
export interface ByteRange {
  readonly start: number;
  readonly end: number;
}

/** Add a range to a sorted, non-overlapping list, joining what it touches. */
export function addRange(
  ranges: readonly ByteRange[],
  added: ByteRange,
): readonly ByteRange[] {
  if (added.end <= added.start) return ranges;
  let { start, end } = added;
  const apart: ByteRange[] = [];
  for (const range of ranges) {
    if (range.end < start || range.start > end) {
      apart.push(range);
    } else {
      start = Math.min(start, range.start);
      end = Math.max(end, range.end);
    }
  }
  return [...apart, { start, end }].sort((a, b) => a.start - b.start);
}

/**
 * `DataView`, over a file instead of a buffer.
 *
 * Every accessor has the name, arguments, default endianness and `RangeError`
 * of its native counterpart, but reads and writes only the bytes it names:
 * nothing else in the file is loaded or rewritten. Given an analysis, `getField`
 * and `setField` do the same by name. The ranges written so far are kept in
 * `dirty`, which is what a save has to copy.
 */
export class FileDataView {
  readonly byteOffset = 0;
  #store: ByteStore;
  #analysis: Analysis | null;
  #dirty: readonly ByteRange[] = [];
  #scratch = new DataView(new ArrayBuffer(8));

  constructor(store: ByteStore, analysis: Analysis | null = null) {
    this.#store = store;
    this.#analysis = analysis;
  }

  get byteLength(): number {
    return this.#store.getSize();
  }

  /** Where the fields are now; replaced when a value moves. */
  get analysis(): Analysis | null {
    return this.#analysis;
  }

  /** Feed the view the map that an analyze step produced from it. */
  setAnalysis(analysis: Analysis | null): void {
    this.#analysis = analysis;
  }

  get dirty(): readonly ByteRange[] {
    return this.#dirty;
  }

  markDirty(range: ByteRange): void {
    this.#dirty = addRange(this.#dirty, range);
  }

  clearDirty(): void {
    this.#dirty = [];
  }

  #check(offset: number, size: number): void {
    if (
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset + size > this.byteLength
    ) {
      throw new RangeError("Offset is outside the bounds of the DataView");
    }
  }

  #load(offset: number, size: number): DataView {
    this.#check(offset, size);
    readExactly(
      this.#store,
      new Uint8Array(this.#scratch.buffer as ArrayBuffer, 0, size),
      offset,
    );
    return this.#scratch;
  }

  #save(offset: number, size: number): void {
    this.setBytes(
      offset,
      new Uint8Array(this.#scratch.buffer as ArrayBuffer, 0, size),
    );
  }

  getInt8(offset: number): number {
    return this.#load(offset, 1).getInt8(0);
  }

  getUint8(offset: number): number {
    return this.#load(offset, 1).getUint8(0);
  }

  getInt16(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 2).getInt16(0, littleEndian);
  }

  getUint16(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 2).getUint16(0, littleEndian);
  }

  getInt32(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 4).getInt32(0, littleEndian);
  }

  getUint32(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 4).getUint32(0, littleEndian);
  }

  getFloat32(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 4).getFloat32(0, littleEndian);
  }

  getFloat64(offset: number, littleEndian?: boolean): number {
    return this.#load(offset, 8).getFloat64(0, littleEndian);
  }

  getBigInt64(offset: number, littleEndian?: boolean): bigint {
    return this.#load(offset, 8).getBigInt64(0, littleEndian);
  }

  getBigUint64(offset: number, littleEndian?: boolean): bigint {
    return this.#load(offset, 8).getBigUint64(0, littleEndian);
  }

  setInt8(offset: number, value: number): void {
    this.#scratch.setInt8(0, value);
    this.#save(offset, 1);
  }

  setUint8(offset: number, value: number): void {
    this.#scratch.setUint8(0, value);
    this.#save(offset, 1);
  }

  setInt16(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setInt16(0, value, littleEndian);
    this.#save(offset, 2);
  }

  setUint16(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setUint16(0, value, littleEndian);
    this.#save(offset, 2);
  }

  setInt32(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setInt32(0, value, littleEndian);
    this.#save(offset, 4);
  }

  setUint32(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setUint32(0, value, littleEndian);
    this.#save(offset, 4);
  }

  setFloat32(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setFloat32(0, value, littleEndian);
    this.#save(offset, 4);
  }

  setFloat64(offset: number, value: number, littleEndian?: boolean): void {
    this.#scratch.setFloat64(0, value, littleEndian);
    this.#save(offset, 8);
  }

  setBigInt64(offset: number, value: bigint, littleEndian?: boolean): void {
    this.#scratch.setBigInt64(0, value, littleEndian);
    this.#save(offset, 8);
  }

  setBigUint64(offset: number, value: bigint, littleEndian?: boolean): void {
    this.#scratch.setBigUint64(0, value, littleEndian);
    this.#save(offset, 8);
  }

  getBytes(offset: number, length: number): Uint8Array<ArrayBuffer> {
    this.#check(offset, length);
    const bytes = new Uint8Array(length);
    readExactly(this.#store, bytes, offset);
    return bytes;
  }

  /** Overwrite in place. Like every `DataView` setter, it never grows the file. */
  setBytes(offset: number, bytes: Uint8Array<ArrayBuffer>): void {
    this.#check(offset, bytes.length);
    writeExactly(this.#store, bytes, offset);
    this.markDirty({ start: offset, end: offset + bytes.length });
  }

  /** Read a field of the analysis; `null` when the file does not have it. */
  getField(id: string): number | string | null {
    const field = this.#analysis?.fields.get(id);
    if (!field) return null;
    return decodeField(this.getBytes(field.offset, field.reserved), field);
  }

  /**
   * Write a field of the analysis. The returned plan says what happened: `ok`
   * and `relocated` were applied, anything else left the file untouched.
   */
  setField(id: string, value: number | string): Plan {
    if (!this.#analysis) throw new Error("The view has no analysis");
    const result = plan(
      this.#analysis,
      typeof value === "number"
        ? Mutation.number({ id, value })
        : Mutation.ascii({ id, value }),
    );
    if (result._tag === "ok") {
      for (const write of result.planned.writes) {
        this.setBytes(write.offset, new Uint8Array(write.bytes));
      }
    } else if (result._tag === "relocated") {
      this.#relocate(result.relocated);
    }
    return result;
  }

  #relocate({ analysis, removed, inserted, writes }: Relocated): void {
    const size = this.byteLength;
    const cutEnd = removed.at + removed.length;
    const insertAt = inserted.at - removed.length;
    const tailAt = insertAt + inserted.bytes.length;

    // The middle goes first: a tail that moves left would overwrite it.
    moveBytes(this.#store, cutEnd, removed.at, inserted.at - cutEnd);
    moveBytes(this.#store, inserted.at, tailAt, size - inserted.at);
    writeExactly(this.#store, new Uint8Array(inserted.bytes), insertAt);
    const next = tailAt + size - inserted.at;
    if (next < size) this.#store.truncate(next);

    // Everything after the first moved byte has a new offset.
    this.markDirty({
      start: removed.length > 0 ? removed.at : insertAt,
      end: next,
    });
    this.#dirty = this.#dirty
      .map(({ start, end }) => ({ start, end: Math.min(end, next) }))
      .filter(({ start, end }) => end > start);
    for (const write of writes) {
      this.setBytes(write.offset, new Uint8Array(write.bytes));
    }
    this.#analysis = analysis;
  }
}
