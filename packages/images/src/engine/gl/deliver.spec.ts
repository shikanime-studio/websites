import * as fc from "fast-check";
import { expect, it } from "vitest";
import { wholeOf } from "./deliver";

it("keeps every whole number that was made a fraction", async () => {
  await fc.assert(
    fc.property(fc.array(fc.nat(65535)), (numbers) => {
      const fractions = Float32Array.from(numbers, (number) => number / 65535);
      expect([...wholeOf(fractions)]).toEqual(numbers);
    }),
  );
});
