import type { Size } from "../engine/passes/framing";
import type { Anchor, Laying as Laid } from "./watermark";

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  AcrossSchema,
  anchorAt,
  DownSchema,
  MostMargin,
  placeWatermark,
} from "./watermark";

type Laying = Omit<Laid, "opacity">;

const side = fc.integer({ min: 1, max: 12_000 });
const size = fc.record({ width: side, height: side });
/** Also what no slider gives, since what is stored may be anything. */
const share = fc.double({ min: -1, max: 2, noNaN: true });
const anchors = AcrossSchema.literals.flatMap((across) =>
  DownSchema.literals.map((down): Anchor => ({ across, down })),
);
const anchor = fc.constantFrom(...anchors);

describe("placeWatermark", () => {
  it("is always all on the photo, in whole pixels", async () => {
    await fc.assert(
      fc.property(
        ...([size, size, anchor, share, share] as const),
        (own, photo, anchor, size, margin) => {
          const area = placeWatermark(own, photo, { anchor, size, margin });
          expect(Object.values(area).every(Number.isInteger)).toBe(true);
          expect(area.width).toBeGreaterThan(0);
          expect(area.height).toBeGreaterThan(0);
          expect(area.left).toBeGreaterThanOrEqual(0);
          expect(area.top).toBeGreaterThanOrEqual(0);
          expect(area.left + area.width).toBeLessThanOrEqual(photo.width);
          expect(area.top + area.height).toBeLessThanOrEqual(photo.height);
        },
      ),
    );
  });

  /**
   * How far whole pixels can move it. A margin is less than a pixel off, on both
   * sides of the room, so the room is less than two off. What fills one side of
   * the room grows by as much, and its other side by that times its proportions.
   */
  const mostOff = (own: Size, photo: Size, { size, margin }: Laying) => {
    const gap = Math.floor(margin * Math.min(photo.width, photo.height));
    const across = (photo.width - 2 * gap) / (photo.height - 2 * gap);
    const ratio = own.width / own.height;
    const off = (own: number, room: number) =>
      1 + 2 * size * Math.max(1, Math.min(own, room));
    const width = off(ratio, across);
    const height = off(1 / ratio, 1 / across);
    // It begins after the margin, which is less than one off.
    return { width, height, left: 1 + width, top: 1 + height };
  };

  it("is in the same place on a smaller copy of the photo", async () => {
    const large = fc.integer({ min: 200, max: 4000 });
    const fraction = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        ...([fc.record({ width: large, height: large }), size] as const),
        ...([anchor, fraction, fc.integer({ min: 2, max: 5 })] as const),
        fc.double({ min: 0, max: MostMargin, noNaN: true }),
        (small, own, anchor, size, times, margin) => {
          const laying = { anchor, size, margin };
          const photo = {
            width: small.width * times,
            height: small.height * times,
          };
          const [a, b] = [small, photo].map((on) =>
            placeWatermark(own, on, laying),
          );
          const most = mostOff(own, small, laying);
          for (const key of ["left", "top", "width", "height"] as const) {
            const off = Math.abs(b![key] / times - a![key]);
            expect(off).toBeLessThanOrEqual(most[key]);
          }
        },
      ),
      {
        // As wide as the room, so that a pixel of height is almost four of width.
        examples: [
          [
            { width: 484, height: 200 },
            { width: 4052, height: 1072 },
            { across: "left", down: "top" },
            ...([0.9687590732245515, 3, 0.24833333333333332] as const),
          ],
        ],
      },
    );
  });

  it("is as far from each side that it is at as the margin says", async () => {
    await fc.assert(
      fc.property(
        ...([size, size, anchor] as const),
        fc.double({ min: 0, max: MostMargin, noNaN: true }),
        (own, photo, anchor, margin) => {
          const { left, top, width, height } = placeWatermark(own, photo, {
            ...{ anchor, size: 0.5, margin },
          });
          const gap = Math.floor(margin * Math.min(photo.width, photo.height));
          const right = photo.width - left - width;
          const bottom = photo.height - top - height;
          const { across, down } = anchor;
          if (across === "left") expect(left).toBe(gap);
          if (across === "right") expect(right).toBe(gap);
          if (across === "center")
            expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
          if (down === "top") expect(top).toBe(gap);
          if (down === "bottom") expect(bottom).toBe(gap);
          if (down === "middle")
            expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });
});

describe("anchorAt", () => {
  it("is where a small watermark then has its middle", async () => {
    const photo = { width: 3000, height: 3000 };
    for (const anchor of anchors) {
      const area = placeWatermark({ width: 1, height: 1 }, photo, {
        ...{ anchor, size: 0.1, margin: 0 },
      });
      const middle = [
        (area.left + area.width / 2) / photo.width,
        (area.top + area.height / 2) / photo.height,
      ] as const;
      expect(anchorAt(...middle)).toEqual(anchor);
    }
  });

  it("knows one for any point, also beside the photo", async () => {
    await fc.assert(
      fc.property(share, share, (x, y) => {
        expect(anchors).toContainEqual(anchorAt(x, y));
      }),
    );
  });
});
