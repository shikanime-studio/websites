import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moreBeside } from "./scroll-more";

const size = fc.integer({ min: 1, max: 4000 });

describe("moreBeside", () => {
  it("says nothing of a row that fits", async () => {
    await fc.assert(
      fc.property(size, (width) => {
        const row = { scrollLeft: 0, clientWidth: width, scrollWidth: width };
        expect(moreBeside(row)).toBe("");
      }),
    );
  });

  it("names the sides that are out of sight", async () => {
    const hidden = fc.integer({ min: 2, max: 4000 });
    await fc.assert(
      fc.property(size, hidden, hidden, (clientWidth, before, after) => {
        const row = (scrollLeft: number) =>
          moreBeside({
            scrollLeft,
            clientWidth,
            scrollWidth: before + clientWidth + after,
          });
        expect(row(0)).toBe("after");
        expect(row(before)).toBe("before after");
        expect(row(before + after)).toBe("before");
      }),
    );
  });
});
