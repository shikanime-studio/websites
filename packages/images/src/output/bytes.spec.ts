import type { Bytes } from "./bytes";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { concat, deflate, latin, readAll, u16, u32 } from "./bytes";

const bytes = fc
  .uint8Array({ maxLength: 300 })
  .map((value): Bytes => new Uint8Array(value));

describe("concat", () => {
  it("is all of the bytes, in order", async () => {
    await fc.assert(
      fc.property(fc.array(bytes), (parts) => {
        expect([...concat(...parts)]).toEqual(parts.flatMap((it) => [...it]));
      }),
    );
  });
});

describe("numbers and letters", () => {
  it("are read back as they were written", async () => {
    const letters = fc.string({ unit: "binary-ascii" });
    await fc.assert(
      fc.property(
        fc.array(fc.nat(0xffff)),
        fc.array(fc.nat(0xffffffff)),
        letters,
        (shorts, longs, text) => {
          const two = new DataView(u16(...shorts).buffer);
          shorts.forEach((it, i) => expect(two.getUint16(i * 2)).toBe(it));
          const four = new DataView(u32(...longs).buffer);
          longs.forEach((it, i) => expect(four.getUint32(i * 4)).toBe(it));
          expect(String.fromCharCode(...latin(text))).toBe(text);
        },
      ),
    );
  });
});

describe("deflate", () => {
  it("is undone by what every browser has", async () => {
    await fc.assert(
      fc.property(bytes, async (value) => {
        const packed = new Blob([await deflate(value)]).stream();
        const unpacked = packed.pipeThrough(new DecompressionStream("deflate"));
        expect(await readAll(unpacked)).toEqual(value);
      }),
    );
  });
});
