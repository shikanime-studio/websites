import * as fc from "fast-check";
import { expect, it } from "vitest";
import { costOf, MeterSchema, mostUnits, prices } from "./prices";

const meter = fc.constantFrom(...MeterSchema.literals);
const units = fc.integer({ min: 1, max: mostUnits });

it("costs a whole amount, never less than the price and never a unit more", async () => {
  await fc.assert(
    fc.property(meter, units, (meter, units) => {
      const cost = costOf(meter, units);
      expect(Number.isSafeInteger(cost)).toBe(true);
      const { micros, units: per } = prices[meter];
      const exact = BigInt(units) * BigInt(micros);
      expect(BigInt(cost) * BigInt(per) >= exact).toBe(true);
      expect((BigInt(cost) - 1n) * BigInt(per) < exact).toBe(true);
    }),
  );
});

it("is never cheaper in parts", async () => {
  const half = fc.integer({ min: 1, max: mostUnits / 2 });
  await fc.assert(
    fc.property(meter, half, half, (meter, one, other) => {
      expect(costOf(meter, one + other)).toBeLessThanOrEqual(
        costOf(meter, one) + costOf(meter, other),
      );
    }),
  );
});
