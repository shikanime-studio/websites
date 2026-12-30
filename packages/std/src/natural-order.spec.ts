import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { natural } from "./natural-order";

describe("natural", () => {
  it("sorts names that differ in a number by that number", async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z_]{0,8}$/),
        fc.nat(),
        fc.nat(),
        (name, first, second) => {
          expect(natural(`${name}${first}.jpg`, `${name}${second}.jpg`)).toBe(
            Math.sign(first - second),
          );
        },
      ),
    );
  });

  it("is an order", async () => {
    const texts = fc.string({ unit: "grapheme" });
    await fc.assert(
      fc.property(texts, texts, texts, (a, b, c) => {
        expect(natural(a, a)).toBe(0);
        expect(natural(a, b) + natural(b, a)).toBe(0);
        const [first, second, third] = [a, b, c].sort(natural);
        expect(natural(first!, second!)).toBeLessThanOrEqual(0);
        expect(natural(first!, third!)).toBeLessThanOrEqual(0);
      }),
    );
  });
});
