import {
  correctionOf,
  lens,
  paramValues,
  unbend,
} from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawPicture } from "../../testings/picture";
import { wallsOf } from "./walls";

const limits = {
  ...{ mostTilt: 8, shortestLine: 0.06, leastLines: 0.2, leastGain: 0.15 },
};
const [Width, Height] = [200, 150];
const Size = { width: Width, height: Height };

/** Boards of a wall, as they are in a photo that needs this correction. */
function boards(vertical: number, tilt: number, wide: number) {
  const params = paramValues(lens, { [lens.id]: { vertical } });
  const correction = correctionOf(lens.lens(undefined, params), Size);
  const radians = (tilt * Math.PI) / 180;
  return drawPicture(Width, Height, (x, y) => {
    const taken = [(x + 0.5) / Width, (y + 0.5) / Height] as const;
    const [u, v] = correction ? unbend(correction, taken) : taken;
    const across =
      (u - 0.5) * Width * Math.cos(radians) +
      (v - 0.5) * Height * Math.sin(radians);
    const board = (wide / 3) * Math.sin((across / wide) * Math.PI);
    const light = 130 + 70 * Math.max(-1, Math.min(1, board));
    return [light, light, light];
  });
}
const places = fc.integer({ min: -95, max: 95 }).map((at) => at / 100);
const wide = fc.integer({ min: 14, max: 30 });
const turned = fc.double({ min: -6, max: 6, noNaN: true });

describe("walls that lean in", () => {
  it("are told by their lines, with how the camera leaned", async () => {
    await fc.assert(
      fc.property(places, turned, wide, (vertical, tilt, width) => {
        const walls = wallsOf(boards(vertical, tilt, width), limits);
        expect(walls).not.toBeNull();
        // A slight lean can pass for none, as lines hardly tell it from that.
        const most = walls!.vertical === 0 ? 0.15 : 0.1;
        expect(Math.abs(walls!.vertical - vertical)).toBeLessThan(most);
        expect(Math.abs(walls!.tilt - tilt)).toBeLessThan(0.75);
      }),
      { numRuns: 8 },
    );
  });

  it("are not told by a picture without long lines", async () => {
    await fc.assert(
      fc.property(fc.nat(255), fc.nat(255), (from, to) => {
        const soft = drawPicture(Width, Height, (x, y) => [
          ...([
            from + ((to - from) * x) / Width,
            (to * y) / Height,
            90,
          ] as const),
        ]);
        expect(wallsOf(soft, limits)).toBeNull();
      }),
      { numRuns: 8 },
    );
  });
});
