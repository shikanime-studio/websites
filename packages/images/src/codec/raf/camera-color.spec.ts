import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cameraToSrgb } from "./camera-color";

/** Cameras from every row of the table, and one it does not have. */
const model = fc.oneof(
  fc.constantFrom("X-T2", "X-T4", "X100VI", "FinePix X100", "GFX 50S", "X30"),
  fc.string(),
);

describe("cameraToSrgb", () => {
  it("keeps every gray as it is, for any camera", async () => {
    await fc.assert(
      fc.property(
        model,
        fc.double({ min: 0, max: 1, noNaN: true }),
        (name, gray) => {
          const matrix = cameraToSrgb(name);
          expect(matrix).toHaveLength(9);
          for (const row of [0, 3, 6]) {
            const [r, g, b] = matrix.slice(row, row + 3) as [
              number,
              number,
              number,
            ];
            expect(r * gray + g * gray + b * gray).toBeCloseTo(gray, 6);
          }
        },
      ),
    );
  });

  it("makes colors stronger, since sensors see them duller than they are", async () => {
    await fc.assert(
      fc.property(model, (name) => {
        const matrix = cameraToSrgb(name);
        for (const diagonal of [0, 4, 8]) {
          expect(matrix[diagonal]).toBeGreaterThan(1);
        }
      }),
    );
  });
});
