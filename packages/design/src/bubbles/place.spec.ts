import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BubbleGap, placeBubble } from "./place";

const length = (max: number) => fc.integer({ min: 1, max });
const place = fc.integer({ min: 0, max: 2000 });
const key = fc.record({
  left: place,
  top: place,
  width: length(200),
  height: length(200),
});
/** A bubble, and a window that it fits in. */
const bubbleInWindow = fc
  .tuple(length(300), length(100), length(2000))
  .map(([width, height, more]) => ({
    bubble: { width, height },
    windowWidth: width + 2 * BubbleGap + more,
  }));

describe("the place of a bubble", () => {
  it("is in the window, wherever its key is", async () => {
    await fc.assert(
      fc.property(key, bubbleInWindow, (key, { bubble, windowWidth }) => {
        const { left, top } = placeBubble(key, bubble, windowWidth);
        expect(left).toBeGreaterThanOrEqual(BubbleGap);
        expect(left + bubble.width).toBeLessThanOrEqual(
          windowWidth - BubbleGap,
        );
        expect(top).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("never covers its key, and is above it where there is room", async () => {
    await fc.assert(
      fc.property(key, bubbleInWindow, (key, { bubble, windowWidth }) => {
        const { top } = placeBubble(key, bubble, windowWidth);
        const isAbove = top + bubble.height + BubbleGap === key.top;
        const isBelow = top === key.top + key.height + BubbleGap;
        expect(isAbove).toBe(key.top >= bubble.height + BubbleGap);
        expect(isBelow).toBe(!isAbove);
      }),
    );
  });
});
