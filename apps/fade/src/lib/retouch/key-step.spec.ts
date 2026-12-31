import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { keyStep } from "./key-step";

const inside = fc.double({ min: 0, max: 1, noNaN: true });
const place = fc.record({ x: inside, y: inside });
/** Far enough from every edge for the longest step. */
const middle = fc.double({ min: 0.1, max: 0.9, noNaN: true });
const opposite = fc.constantFrom(
  ["ArrowLeft", "ArrowRight"] as const,
  ["ArrowUp", "ArrowDown"] as const,
);

describe("keyStep", () => {
  it("never leaves the photo", async () => {
    await fc.assert(
      fc.property(opposite, fc.boolean(), place, ([key], shiftKey, from) => {
        const { x, y } = keyStep({ key, shiftKey }, from)!;
        for (const at of [x, y]) {
          expect(at).toBeGreaterThanOrEqual(0);
          expect(at).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it("comes back with the opposite key", async () => {
    await fc.assert(
      fc.property(
        opposite,
        fc.boolean(),
        fc.record({ x: middle, y: middle }),
        ([there, back], shiftKey, from) => {
          const away = keyStep({ key: there, shiftKey }, from)!;
          const home = keyStep({ key: back, shiftKey }, away)!;
          expect(away).not.toEqual(from);
          expect(home.x).toBeCloseTo(from.x);
          expect(home.y).toBeCloseTo(from.y);
        },
      ),
    );
  });

  it("leaves every other key alone", async () => {
    await fc.assert(
      fc.property(
        fc.string().filter((key) => !key.startsWith("Arrow")),
        fc.boolean(),
        place,
        (key, shiftKey, from) => {
          expect(keyStep({ key, shiftKey }, from)).toBeUndefined();
        },
      ),
    );
  });
});
