import type { Findings } from "./shoot";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lookOf } from "./likeness";
import { anyTiles, drawPicture } from "./picture-fixture";
import { FindingsSchema, hasClosedEyes, isBlurry, sortShoot } from "./shoot";

const level = fc.double({ min: 0, max: 1, noNaN: true });

/** Photos of a few scenes, so that some are of the same. */
const shoot = fc
  .array(anyTiles, { minLength: 1, maxLength: 3 })
  .chain((scenes) => {
    const looks = scenes.map((tiles) =>
      lookOf(drawPicture(64, 64, (x, y) => tiles(x / 64, y / 64))),
    );
    const photo: fc.Arbitrary<Findings> = fc.record({
      sharpness: fc.option(level),
      eyes: fc.option(fc.array(level, { maxLength: 3 })),
      look: fc.constantFrom(...looks),
      ratio: fc.constantFrom(1.5, 2 / 3),
    });
    return fc.array(fc.option(photo, { nil: undefined }), { maxLength: 12 });
  });

describe("sortShoot", () => {
  it("offers the best without faults, and one of each set that has any", async () => {
    await fc.assert(
      fc.property(shoot, (photos) => {
        const { best, sets, similar, blurry, closed } = sortShoot(photos);
        const spoiled = new Set([...blurry, ...closed]);
        for (const index of best) {
          expect(photos[index]).toBeDefined();
          expect(spoiled.has(index)).toBe(false);
        }
        expect(similar).toHaveLength(sets.flat().length);
        const inSets = new Set(similar);
        photos.forEach((findings, index) => {
          if (!findings) {
            expect([...best, ...similar, ...spoiled]).not.toContain(index);
            return;
          }
          expect(blurry.includes(index)).toBe(isBlurry(findings));
          expect(closed.includes(index)).toBe(hasClosedEyes(findings));
          // One that is like no other is lost only for a fault.
          if (!inSets.has(index)) {
            expect(best.includes(index)).toBe(!spoiled.has(index));
          }
        });
        for (const set of sets) {
          const fine = set.filter((index) => !spoiled.has(index));
          const taken = set.filter((index) => best.includes(index));
          expect(taken).toHaveLength(Math.min(1, fine.length));
          const sharpness = (index: number) => photos[index]!.sharpness ?? 0;
          for (const index of taken) {
            for (const place of fine) {
              expect(sharpness(index)).toBeGreaterThanOrEqual(sharpness(place));
            }
          }
          // One on its side is never with one that is not.
          expect(new Set(set.map((i) => photos[i]!.ratio)).size).toBe(1);
        }
      }),
      { numRuns: 60 },
    );
  });

  it("reads back what was found, and nothing else", async () => {
    const read = Schema.decodeUnknownOption(FindingsSchema);
    await fc.assert(
      fc.property(shoot, fc.anything(), (photos, other) => {
        for (const findings of photos) {
          if (!findings) continue;
          expect(read(findings)).toMatchObject({ value: findings });
          const look = findings.look.slice(1);
          expect(read({ ...findings, look })._tag).toBe("None");
        }
        expect(read(other)._tag).toBe("None");
      }),
      { numRuns: 60 },
    );
  });
});
