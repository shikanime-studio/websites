import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shoots } from "../../testings/shoot";
import { hasClosedEyes, isBlurry, qualityOf } from "./quality";
import { FindingsSchema, sortShoot } from "./shoot";

describe("sortShoot", () => {
  it("offers the best without faults, and one of each set that has any", async () => {
    await fc.assert(
      fc.property(shoots, (photos) => {
        const { best, sets, similar, copies, blurry, closed, quality } =
          sortShoot(photos);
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
          expect(quality[index]).toBe(qualityOf(findings));
          const isCopy = photos
            .slice(0, index)
            .some((before) => before?.digest === findings.digest);
          expect(copies.includes(index)).toBe(isCopy);
          // One that is like no other is lost only for a fault.
          if (!inSets.has(index)) {
            expect(best.includes(index)).toBe(!spoiled.has(index) && !isCopy);
          }
        });
        for (const set of sets) {
          const fine = set.filter(
            (index) => !spoiled.has(index) && !copies.includes(index),
          );
          const taken = set.filter((index) => best.includes(index));
          expect(taken).toHaveLength(Math.min(1, fine.length));
          for (const index of taken) {
            for (const place of fine) {
              expect(quality[index]).toBeGreaterThanOrEqual(quality[place]!);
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
      fc.property(shoots, fc.anything(), (photos, other) => {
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
