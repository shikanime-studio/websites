import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arwToSrgb } from "../arw/arw-color";
import { rafToSrgb } from "../raf/raf-color";

/** Cameras of both tables, and some that they do not have. */
const matrixOf = fc.oneof(
  fc
    .oneof(
      fc.constantFrom("X-T2", "X-T4", "X100VI", "FinePix X100", "X-E5", "X30"),
      fc.string(),
    )
    .map(rafToSrgb),
  fc
    .oneof(
      fc.constantFrom("ILCE-7M4", "ILCE-6000", "DSC-RX10M3", "NEX-7", "ZV-1"),
      fc.string(),
    )
    .map(arwToSrgb),
);

describe("cameraToSrgb", () => {
  it("keeps every gray as it is, for any camera", async () => {
    await fc.assert(
      fc.property(
        matrixOf,
        fc.double({ min: 0, max: 1, noNaN: true }),
        (matrix, gray) => {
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
      fc.property(matrixOf, (matrix) => {
        for (const diagonal of [0, 4, 8]) {
          expect(matrix[diagonal]).toBeGreaterThan(1);
        }
      }),
    );
  });
});
