import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { rollOff } from "./roll-off";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const limit = fc.double({ min: 0.5, max: 1, noNaN: true });
/** Also what is brighter than white. */
const value = fc.double({ min: 0, max: 3, noNaN: true });

describe("rollOff", () => {
  it("never goes over the limit, nor makes anything brighter", async () => {
    await fc.assert(
      fc.property(value, limit, level, (from, most, soft) => {
        const held = rollOff(from, most, soft);
        expect(held).toBeLessThanOrEqual(most + 1e-6);
        expect(held).toBeLessThanOrEqual(from);
      }),
    );
  });

  it("leaves the darker half alone", async () => {
    const dark = fc.double({ min: 0, max: 0.4999, noNaN: true });
    await fc.assert(
      fc.property(dark, limit, level, (from, most, soft) => {
        expect(rollOff(from, most, soft)).toBeCloseTo(from, 3);
      }),
    );
  });

  it("keeps the order of brightness, without a jump", async () => {
    await fc.assert(
      fc.property(value, value, limit, level, (a, b, most, soft) => {
        const by =
          rollOff(Math.max(a, b), most, soft) -
          rollOff(Math.min(a, b), most, soft);
        expect(by).toBeGreaterThanOrEqual(-1e-6);
        expect(by).toBeLessThanOrEqual(Math.abs(a - b) + 1e-6);
      }),
    );
  });

  it("keeps apart what a hard limit makes the same", async () => {
    const soft = fc.double({ min: 0.2, max: 1, noNaN: true });
    await fc.assert(
      fc.property(soft, (by) => {
        expect(rollOff(1, 1, by)).toBeGreaterThan(rollOff(0.95, 1, by));
        expect(rollOff(1.01, 1, by)).toBeGreaterThan(rollOff(1, 1, by));
        expect(rollOff(1.01, 1, 0)).toBeCloseTo(rollOff(1, 1, 0), 3);
      }),
    );
  });
});
