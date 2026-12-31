import type { Anchor } from "./watermark";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  AcrossSchema,
  anchorAt,
  DownSchema,
  MostMargin,
  placeWatermark,
} from "./watermark";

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
          // As far as whole pixels allow. A pixel of margin changes the short
          // side of the room, and that of a wide photo by more on the long one.
          const { width, height } = small;
          const stretch = Math.max(width, height) / Math.min(width, height);
          const most = 5 + 4 * stretch;
          for (const key of ["left", "top", "width", "height"] as const) {
            const apart = Math.abs(b![key] / times - a![key]);
            expect(apart).toBeLessThanOrEqual(most);
          }
        },
      ),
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
