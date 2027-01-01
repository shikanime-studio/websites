import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyTiles, drawPicture } from "../../testings/picture";
import { tiltOf } from "./tilt";

const limits = { mostTilt: 8, shortestLine: 0.06, leastLines: 0.2 };
const [Width, Height] = [240, 160];

/** Boards of a wall, upright or level, in a photo that leans clockwise. */
const boards = (lean: number, wide: number, isLevel: boolean) => {
  const radians = (lean * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  return drawPicture(Width, Height, (x, y) => {
    const across = isLevel ? y * cos - x * sin : x * cos + y * sin;
    // Edges of a photo are never as hard as one between two pixels.
    const board = (wide / 3) * Math.sin((across / wide) * Math.PI);
    const light = 130 + 70 * Math.max(-1, Math.min(1, board));
    return [light, light, light];
  });
};
const wide = fc.integer({ min: 18, max: 50 });

describe("how far a photo leans", () => {
  it("is told by lines, whether they are upright or level", async () => {
    const lean = fc.double({ min: -7.5, max: 7.5, noNaN: true });
    await fc.assert(
      fc.property(lean, wide, fc.boolean(), (angle, width, isLevel) => {
        const tilt = tiltOf(boards(angle, width, isLevel), limits);
        expect(tilt).not.toBeNull();
        expect(Math.abs(tilt! - angle)).toBeLessThanOrEqual(0.6);
      }),
      { numRuns: 40 },
    );
  });

  it("is not told where the camera leans on purpose", async () => {
    const lean = fc.double({ min: 13, max: 32, noNaN: true });
    await fc.assert(
      fc.property(lean, wide, fc.boolean(), (angle, width, isLevel) => {
        expect(tiltOf(boards(angle, width, isLevel), limits)).toBeNull();
      }),
      { numRuns: 20 },
    );
  });

  it("is not told by the outline of what was cut out", async () => {
    const lean = fc.double({ min: -7.5, max: 7.5, noNaN: true });
    await fc.assert(
      fc.property(lean, wide, fc.boolean(), (angle, width, isLevel) => {
        const radians = (angle * Math.PI) / 180;
        const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
        // Dark boards before a light wall, all of them cut out.
        const cut = drawPicture(Width, Height, () => [200, 200, 200]);
        for (let y = 0; y < Height; y++) {
          for (let x = 0; x < Width; x++) {
            const across = isLevel ? y * cos - x * sin : x * cos + y * sin;
            if (Math.floor(across / width) % 2 === 0) continue;
            cut.data.set([20, 20, 20, 0], (y * Width + x) * 4);
          }
        }
        expect(tiltOf(cut, limits)).toBeNull();
      }),
      { numRuns: 20 },
    );
  });

  it("is not told by what is transparent, or soft", async () => {
    await fc.assert(
      fc.property(anyTiles, wide, (tiles, width) => {
        const clear = boards(3, width, true);
        for (let at = 3; at < clear.data.length; at += 4) clear.data[at] = 0;
        expect(tiltOf(clear, limits)).toBeNull();
        const [red, green, blue] = tiles(0, 0);
        const soft = drawPicture(Width, Height, (x, y) => [
          (red * x) / Width,
          (green * y) / Height,
          blue,
        ]);
        expect(tiltOf(soft, limits)).toBeNull();
      }),
      { numRuns: 20 },
    );
  });
});
