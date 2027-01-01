import * as fc from "fast-check";
import { expect, it } from "vitest";
import { fitted } from "./added-pictures";

const edge = fc.integer({ min: 1, max: 20_000 });

it("fits a picture in an edge, in its shape, and never makes it larger", async () => {
  await fc.assert(
    fc.property(edge, edge, edge, (width, height, most) => {
      const small = fitted({ width, height }, most);
      expect(Math.max(small.width, small.height)).toBe(
        Math.min(most, Math.max(width, height)),
      );
      expect(Math.min(small.width, small.height)).toBeGreaterThan(0);
      const scale = Math.min(1, most / Math.max(width, height));
      expect(Math.abs(small.width - width * scale)).toBeLessThanOrEqual(1);
      expect(Math.abs(small.height - height * scale)).toBeLessThanOrEqual(1);
    }),
  );
});
