import * as fc from "fast-check";
import { expect, it } from "vitest";
import { columnsFor } from "./tiles";

const side = fc.integer({ min: 1, max: 4000 });
const box = fc.record({ width: side, height: side });
const count = fc.integer({ min: 1, max: 12 });

it("leaves each photo the largest square there is", async () => {
  await fc.assert(
    fc.property(count, box, fc.nat(), (photos, { width, height }, other) => {
      const sizeIn = (columns: number) =>
        Math.min(width / columns, height / Math.ceil(photos / columns));
      const columns = columnsFor(photos, { width, height });
      expect(columns).toBeLessThanOrEqual(photos);
      expect(sizeIn(columns)).toBeGreaterThanOrEqual(
        sizeIn((other % photos) + 1),
      );
    }),
  );
});
