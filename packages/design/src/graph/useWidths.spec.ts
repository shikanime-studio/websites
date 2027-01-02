import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { withWidth } from "./useWidths";

const widths = fc
  .uniqueArray(fc.tuple(fc.uuid(), fc.nat()), { selector: ([id]) => id })
  .map((entries) => new Map(entries));
const width = fc.option(fc.nat(), { nil: undefined });

describe("withWidth", () => {
  it("changes this width only, and nothing if it is known", async () => {
    await fc.assert(
      fc.property(widths, fc.uuid(), width, (before, id, next) => {
        const after = withWidth(before, id, next);
        expect(after.get(id)).toBe(next);
        expect(after.has(id)).toBe(next !== undefined);
        for (const [other, its] of before) {
          if (other !== id) expect(after.get(other)).toBe(its);
        }
        expect(withWidth(after, id, next)).toBe(after);
      }),
    );
  });
});
