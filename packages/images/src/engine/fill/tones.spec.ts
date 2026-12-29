import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Pixel } from "./level";
import { LevelFill } from "./level-fill";
import { matchTones } from "./tones";

const Width = 48;
const Height = 32;

describe("matchTones", () => {
  it("makes up for light that is not the same where it is copied from", async () => {
    const slope = fc.double({ min: -0.4, max: 0.4, noNaN: true });
    await fc.assert(
      fc.property(slope, slope, (right, down) => {
        const lightAt = (at: number) =>
          120 + right * (at % Width) + down * Math.floor(at / Width);
        const marks = Uint8Array.from({ length: Width * Height }, (_, at) => {
          const [x, y] = [at % Width, Math.floor(at / Width)];
          return x >= 24 && x < 32 && y >= 12 && y < 20
            ? Pixel.hole
            : Pixel.known;
        });
        const colors = Float32Array.from(
          { length: Width * Height * 3 },
          (_, i) => lightAt(Math.floor(i / 3)),
        );
        const fill = new LevelFill({
          ...{ width: Width, height: Height, marks, colors },
        });
        // All of it from one place, that is lit in another way.
        const [across, below] = [-16, 0];
        fill.cells.forEach((_, cell) =>
          fill.offsets.set([across, below], cell * 2),
        );
        const changes = matchTones(fill);
        for (const change of changes) {
          expect(change).toBeCloseTo(-right * across, 1);
        }
      }),
    );
  });
});
