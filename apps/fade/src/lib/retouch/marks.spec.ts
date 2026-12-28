import * as fc from "fast-check";
import { expect, it } from "vitest";
import { lineThrough, pairsOf } from "./marks";

const place = fc.record({
  x: fc.integer({ min: -999, max: 999 }),
  y: fc.integer({ min: -999, max: 999 }),
});

it("reads every place, in order", async () => {
  await fc.assert(
    fc.property(fc.array(place), (places) => {
      expect(pairsOf(places.flatMap(({ x, y }) => [x, y]))).toEqual(places);
    }),
  );
});

it("goes through every place, in order", async () => {
  await fc.assert(
    fc.property(fc.array(place, { minLength: 1 }), (places) => {
      const numbers = lineThrough(places).match(/-?\d+/g)!.map(Number);
      expect(pairsOf(numbers)).toEqual(places);
    }),
  );
});
