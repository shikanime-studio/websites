import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { partCount, partLength, PartSize } from "./contract";

describe("partLength", () => {
  it("adds up to the file, with no part that is empty", async () => {
    await fc.assert(
      fc.property(fc.nat(20 * PartSize), (size) => {
        const lengths = Array.from({ length: partCount(size) }, (_, part) =>
          partLength(size, part),
        );
        expect(lengths.reduce((sum, length) => sum + length, 0)).toBe(size);
        expect(lengths.every((length) => length > 0)).toBe(true);
        expect(partLength(size, lengths.length)).toBe(0);
      }),
    );
  });
});
