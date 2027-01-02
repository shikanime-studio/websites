import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sheetsOf } from "./gallery";

describe("the sheets of a gallery", () => {
  it("hold every card once, in order, and only the last has room left", async () => {
    await fc.assert(
      fc.property(fc.array(fc.nat(), { maxLength: 300 }), (cards) => {
        const sheets = sheetsOf(cards);
        expect(sheets.flat()).toEqual(cards);
        const [first] = sheets;
        for (const sheet of sheets.slice(0, -1)) {
          expect(sheet).toHaveLength(first?.length ?? 0);
        }
      }),
    );
  });
});
