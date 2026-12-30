import type { Ground } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { groundPixels } from "./plot-ground";

const size = fc.integer({ min: 1, max: 20 });

describe("groundPixels", () => {
  it("has each place where it is on the plot, up from the bottom", async () => {
    const places: Ground = (x, y) => [x, y, 0];
    await fc.assert(
      fc.property(size, size, (width, height) => {
        const pixels = groundPixels(places, width, height);
        expect(pixels).toHaveLength(width * height * 4);
        for (let i = 0; i < width * height; i++) {
          const [x, y, , alpha] = pixels.subarray(i * 4, i * 4 + 4);
          const [column, row] = [i % width, Math.floor(i / width)];
          expect(Math.floor((x! / 255) * width)).toBe(column);
          expect(Math.floor((1 - y! / 255) * height)).toBe(row);
          expect(alpha).toBe(255);
        }
      }),
    );
  });
});
