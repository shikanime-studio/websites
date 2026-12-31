import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BitWriter } from "../../testings/bits";
import { BitReader } from "./bit-reader";

/** Numbers with their bits, and rows of zeros that end with a one. */
const piece = fc.oneof(
  fc
    .integer({ min: 0, max: 24 })
    .chain((bits) => fc.nat(2 ** bits - 1).map((value) => ({ bits, value }))),
  fc.nat(100).map((zeros) => ({ zeros })),
);

const write = (
  pieces: ReadonlyArray<typeof piece extends fc.Arbitrary<infer A> ? A : never>,
) => {
  const writer = new BitWriter();
  for (const one of pieces) {
    if ("zeros" in one) writer.put(1, one.zeros + 1);
    else writer.put(one.value, one.bits);
  }
  return writer.finish();
};

describe("bitReader", () => {
  it("reads what was written", async () => {
    await fc.assert(
      fc.property(fc.array(piece), (pieces) => {
        const reader = new BitReader(write(pieces));
        for (const one of pieces) {
          if ("zeros" in one) {
            expect(reader.takeZeros()).toBe(one.zeros);
            continue;
          }
          expect(reader.peek(one.bits)).toBe(one.value);
          expect(reader.take(one.bits)).toBe(one.value);
        }
        expect(() => reader.finish()).not.toThrow();
      }),
    );
  });

  it("notices bits that are missing, or many that are left", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 65, max: 500 }), (length) => {
        const bytes = new Uint8Array(length).fill(1);
        expect(() => new BitReader(bytes).finish()).toThrow(RangeError);
        const past = new BitReader(bytes);
        const read = () => {
          for (let i = 0; i <= length; i++) past.take(8);
          past.finish();
        };
        expect(read).toThrow(RangeError);
        const empty = new BitReader(new Uint8Array(length));
        expect(() => empty.takeZeros()).toThrow(RangeError);
      }),
    );
  });
});
