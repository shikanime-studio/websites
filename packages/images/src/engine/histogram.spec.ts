import * as fc from "fast-check";
import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { countPixels, scaleHistogram } from "./histogram";

const counts = fc.array(fc.nat(1e8), { minLength: 768, maxLength: 768 });

describe("scaleHistogram", () => {
  it("keeps the proportions of all channels, with the highest at 100", async () => {
    await fc.assert(
      fc.property(counts, (counted) => {
        const { r, g, b } = scaleHistogram(counted);
        expect([r.length, g.length, b.length]).toEqual([256, 256, 256]);
        const top = Math.max(...counted);
        [...r, ...g, ...b].forEach((level, i) => {
          expect(level).toBeCloseTo((counted[i]! / Math.max(1, top)) * 100, 6);
        });
      }),
      { examples: [[Array.from<number>({ length: 768 }).fill(0)]] },
    );
  });
});

describe("countPixels", () => {
  it("compiles to a shader", () => {
    expect(tgpu.resolve([countPixels])).toContain("fn countPixels");
  });
});
