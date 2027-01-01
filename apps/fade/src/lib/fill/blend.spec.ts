import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { shiftAll, shiftOf } from "./blend";

const fillPolicy = usual.page.fill;
const { mostShift } = fillPolicy;
// Far enough from both ends for no color to be cut off.
const level = fc.integer({ min: 60, max: 190 });
const pixel = fc.tuple(level, level, level, fc.constant(255));
const change = fc.integer({ min: -mostShift, max: mostShift });
const shift = fc.tuple(change, change, change);

const Channels = [0, 1, 2, 3];
const pixelsOf = (pixels: readonly (readonly number[])[]) =>
  new Uint8ClampedArray(pixels.flat());

describe("the colors of an answer", () => {
  it("become those of the photo again, by what was not painted", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(pixel, pixel, fc.boolean()), {
          ...{ minLength: 1, maxLength: 60 },
        }),
        shift,
        (places, changed) => {
          // At least one place where nothing was painted.
          const isPainted = places.map(
            ([, , painted], at) => at > 0 && painted,
          );
          const sent = pixelsOf(places.map(([before]) => before));
          const made = pixelsOf(
            places.map(([before, filled], at) =>
              (isPainted[at] ? filled : before).map((value, channel) =>
                channel < 3 ? value - changed[channel]! : value,
              ),
            ),
          );
          const mask = pixelsOf(
            isPainted.map((painted) => Channels.map(() => (painted ? 255 : 0))),
          );
          const found = shiftOf(sent, made, mask, fillPolicy);
          expect(found).toEqual(changed);
          shiftAll(made, found);
          for (const [at, value] of made.entries()) {
            if (!isPainted[Math.floor(at / 4)]) expect(value).toBe(sent[at]);
          }
        },
      ),
    );
  });

  it("are moved by no more than allowed, and not at all without a hint", async () => {
    await fc.assert(
      fc.property(pixel, pixel, (one, other) => {
        const [sent, made] = [pixelsOf([one]), pixelsOf([other])];
        const none = pixelsOf([[0, 0, 0, 255]]);
        for (const value of shiftOf(sent, made, none, fillPolicy)) {
          expect(Math.abs(value)).toBeLessThanOrEqual(mostShift);
        }
        const all = pixelsOf([[255, 255, 255, 255]]);
        expect(shiftOf(sent, made, all, fillPolicy)).toEqual([0, 0, 0]);
      }),
    );
  });
});
