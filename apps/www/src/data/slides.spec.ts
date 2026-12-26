import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { counter, slideAfterKey, slides } from "./slides";

const deck = fc.integer({ min: 1, max: 99 }).chain((total) =>
  fc.record({
    total: fc.constant(total),
    index: fc.nat({ max: total - 1 }),
  }),
);
const forward = fc.constantFrom("ArrowDown", "PageDown", " ");
const back = fc.constantFrom("ArrowUp", "PageUp");
const ours = fc.oneof(forward, back, fc.constantFrom("Home", "End", "r"));

describe("slides", () => {
  it("gives every slide its own address", () => {
    expect(new Set(slides.map(({ id }) => id)).size).toBe(slides.length);
  });

  it("counts from one, on two digits", async () => {
    await fc.assert(
      fc.property(deck, ({ index, total }) => {
        const text = counter(index, total);
        expect(text).toMatch(/^\d\d \/ \d\d$/);
        expect(text.split(" / ").map(Number)).toEqual([index + 1, total]);
      }),
    );
  });

  it("never leaves the deck", async () => {
    await fc.assert(
      fc.property(deck, ours, ({ index, total }, key) => {
        const next = slideAfterKey(key, index, total);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(total);
      }),
    );
  });

  it("comes back to the same slide after one step each way", async () => {
    await fc.assert(
      fc.property(deck, forward, back, ({ index, total }, down, up) => {
        fc.pre(index < total - 1);
        const next = slideAfterKey(down, index, total) ?? Number.NaN;
        expect(next).toBe(index + 1);
        expect(slideAfterKey(up, next, total)).toBe(index);
      }),
    );
  });

  it("leaves other keys to the browser", () => {
    for (const key of ["Tab", "Enter", "Escape", "a", "R"]) {
      expect(slideAfterKey(key, 1)).toBeUndefined();
    }
  });
});
