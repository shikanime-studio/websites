import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isSame } from "./bytes";

describe("isSame", () => {
  it("is true for a copy, wherever it lies in memory", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), fc.nat({ max: 7 }), (bytes, offset) => {
        const around = new Uint8Array(bytes.length + offset);
        around.set(bytes, offset);
        expect(isSame(bytes, around.subarray(offset))).toBe(true);
      }),
    );
  });

  it("is false once a single byte differs, or is missing", async () => {
    await fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 1 }),
        fc.nat(),
        fc.integer({ min: 1, max: 255 }),
        (bytes, place, change) => {
          const other = bytes.slice();
          other[place % bytes.length]! ^= change;
          expect(isSame(bytes, other)).toBe(false);
          expect(isSame(bytes, bytes.subarray(1))).toBe(false);
        },
      ),
    );
  });
});
