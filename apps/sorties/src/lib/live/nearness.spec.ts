import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { point, position } from "../../testings/places";
import { isThere, metersBetween } from "./nearness";

const HALF_WAY_ROUND = Math.PI * 6_371_000;

describe("metersBetween", () => {
  it("is a distance: none to itself, the same both ways, no way round shorter", async () => {
    await fc.assert(
      fc.property(point, point, point, (a, b, c) => {
        const ab = metersBetween(a, b);
        expect(metersBetween(a, a)).toBe(0);
        expect(metersBetween(b, a)).toBeCloseTo(ab, 3);
        expect(ab).toBeGreaterThanOrEqual(0);
        expect(ab).toBeLessThanOrEqual(HALF_WAY_ROUND + 1);
        expect(ab).toBeLessThanOrEqual(
          metersBetween(a, c) + metersBetween(c, b) + 1,
        );
      }),
    );
  });

  it("is the same along any meridian for the same latitudes", async () => {
    const half = fc.double({ min: -90, max: 90, noNaN: true });
    await fc.assert(
      fc.property(half, half, point, (one, other, { lng }) => {
        expect(
          metersBetween({ lat: one, lng }, { lat: other, lng }),
        ).toBeCloseTo((Math.abs(one - other) / 180) * HALF_WAY_ROUND, 0);
      }),
    );
  });
});

describe("isThere", () => {
  it("is only said of who surely is near", async () => {
    // About as far as a few streets, or much further.
    const step = fc.oneof(
      fc.double({ min: -0.003, max: 0.003, noNaN: true }),
      fc.double({ min: -9, max: 9, noNaN: true }),
    );
    await fc.assert(
      fc.property(
        position,
        step,
        step,
        fc.integer({ min: 1, max: 5000 }),
        (where, north, east, nearMeters) => {
          const place = {
            lat: Math.max(-90, Math.min(90, where.lat + north)),
            lng: Math.max(-180, Math.min(180, where.lng + east)),
          };
          expect(isThere(where, place, { nearMeters })).toBe(
            where.accuracy <= nearMeters &&
              metersBetween(where, place) <= nearMeters,
          );
          expect(
            isThere({ ...where, accuracy: 0 }, where, { nearMeters }),
          ).toBe(true);
        },
      ),
    );
  });
});
