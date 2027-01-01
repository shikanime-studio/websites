import * as fc from "fast-check";
import { expect, it } from "vitest";
import { fitted } from "./small-picture";

const side = fc.integer({ min: 1, max: 20_000 });

it("fits in the edge, never grows, and keeps its shape", async () => {
  await fc.assert(
    fc.property(side, side, side, (width, height, edge) => {
      const small = fitted({ width, height }, edge);
      expect(Math.max(small.width, small.height)).toBeLessThanOrEqual(
        Math.min(edge, Math.max(width, height)),
      );
      expect(
        Math.abs(small.width * height - small.height * width),
      ).toBeLessThanOrEqual(Math.max(width, height));
    }),
  );
});
