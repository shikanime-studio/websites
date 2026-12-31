// @vitest-environment node
import type { StarCount } from "@shikanime-studio/images";
import { packetOfMarks } from "@shikanime-studio/images";
import { tiffWith } from "@shikanime-studio/images/testings/tiff-with-notes";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scanPlace } from "../photos/fs";
import { memoryPlace } from "../projects/place-fixture";
import { findNoted, ratingOf } from "./found";
import { Flags, StarCounts } from "./ratings";

const marks = fc.record(
  { stars: fc.constantFrom(...StarCounts), flag: fc.constantFrom(...Flags) },
  { requiredKeys: [] },
);
const raw = fc.constantFrom("image/x-fujifilm-raf", "image/x-sony-arw");

describe("the rating of a photo", () => {
  it("is what stands beside a RAW, and else what is in it", async () => {
    await fc.assert(
      fc.property(raw, marks, marks, (type, inside, beside) => {
        const { stars, flag } = ratingOf(type, inside, beside);
        expect(stars).toBe(beside.stars ?? inside.stars);
        expect(flag).toBe(beside.flag ?? inside.flag);
      }),
    );
  });

  it("is what a JPEG says, but for no stars at all", async () => {
    await fc.assert(
      fc.property(marks, marks, (inside, beside) => {
        const { stars, flag } = ratingOf("image/jpeg", inside, beside);
        expect(stars).toBe((inside.stars || beside.stars) ?? inside.stars);
        expect(flag).toBe(inside.flag ?? beside.flag);
      }),
    );
  });
});

const sidecar = (stars: StarCount) =>
  tiffWith(Result.getOrThrow(packetOfMarks({ stars })));

describe("findNoted", () => {
  it("reads the TIFFs beside photos, and is stopped by no damage", async () => {
    const one = fc.record({
      stars: fc.constantFrom(...StarCounts),
      isWhole: fc.boolean(),
    });
    await fc.assert(
      fc.property(fc.array(one, { maxLength: 8 }), async (all) => {
        const { vfs } = await memoryPlace(
          all.flatMap(({ stars, isWhole }, i) => [
            [`${i}.raf`, "no photo"] as const,
            [
              `${i}.fade.tif`,
              sidecar(stars).slice(0, isWhole ? undefined : -9),
            ],
          ]),
        );
        const photos = await Effect.runPromise(scanPlace(vfs));
        const { ratings: found } = await Effect.runPromise(findNoted(photos));
        for (const { name, key } of photos) {
          const { stars, isWhole } = all[Number.parseInt(name)]!;
          expect(found.get(key)).toEqual(isWhole ? { stars } : {});
        }
      }),
    );
  });
});
