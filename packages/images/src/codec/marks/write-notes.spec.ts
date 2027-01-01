import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { changeBetween, changed } from "./write-notes";

describe("changeBetween", () => {
  it("is no more than what differs, and leads from one to the other", async () => {
    const bytes = fc.uint8Array({ max: 2, maxLength: 12 });
    await fc.assert(
      fc.property(bytes, bytes, (before, after) => {
        const change = changeBetween(before, after);
        if (!change) {
          expect([...after]).toEqual([...before]);
          return;
        }
        expect([...changed(before, change)]).toEqual([...after]);
        const { offset, length } = change;
        expect(before[offset] === after[offset]).toBe(false);
        expect(offset + length).toBeLessThanOrEqual(before.length);
      }),
    );
  });
});
