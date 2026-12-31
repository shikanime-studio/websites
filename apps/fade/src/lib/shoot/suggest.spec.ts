import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shoots } from "../../testings/shoot";
import { Flags, StarCounts } from "../ratings/ratings";
import { sortShoot } from "./shoot";
import { EditedFrom, isWorthEditing, starsFor } from "./suggest";

describe("the stars that Fade suggests", () => {
  it("are for all that was checked, and more for the better", async () => {
    await fc.assert(
      fc.property(shoots, (shoot) => {
        const sorted = sortShoot(shoot);
        const { best, blurry, closed, quality } = sorted;
        const stars = starsFor(sorted);
        const spoiled = new Set([...blurry, ...closed]);
        shoot.forEach((findings, index) => {
          const given = stars[index];
          if (!findings) expect(given).toBeUndefined();
          else if (best.includes(index)) {
            expect(given).toBeGreaterThanOrEqual(3);
          } else expect(given).toBe(spoiled.has(index) ? 1 : 2);
        });
        for (const a of best) {
          for (const b of best) {
            if (quality[a]! <= quality[b]!) continue;
            expect(stars[a]).toBeGreaterThanOrEqual(stars[b]!);
          }
        }
        // There is always something to begin with.
        if (best.length > 0) expect(stars).toContain(5);
      }),
      { numRuns: 60 },
    );
  });
});

describe("a photo that is worth an edit", () => {
  it("is what someone says it is, and only then what was measured", () => {
    for (const flag of Flags) {
      for (const stars of StarCounts) {
        for (const suggested of [undefined, ...StarCounts]) {
          const rating = { stars, flag };
          const isWorth = isWorthEditing({
            rating,
            suggested,
            isEdited: false,
          });
          if (flag !== "unmarked") expect(isWorth).toBe(flag === "picked");
          else if (stars > 0) expect(isWorth).toBe(stars >= EditedFrom);
          else expect(isWorth).toBe((suggested ?? 0) >= EditedFrom);
          expect(isWorthEditing({ rating, suggested, isEdited: true })).toBe(
            false,
          );
        }
      }
    }
  });
});
