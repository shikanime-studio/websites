import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FinishParts, isIdle, seriesOf, usualFinish } from "./finish";

interface Photo {
  readonly id: number;
  readonly scene: number;
  /** What it shows. */
  readonly place: number;
  readonly quality: number | undefined;
}
const shoots = fc
  .array(
    fc.record({
      scene: fc.integer({ min: 0, max: 4 }),
      place: fc.integer({ min: 0, max: 2 }),
      quality: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), {
        nil: undefined,
      }),
    }),
    { maxLength: 20 },
  )
  .map((photos) => photos.map((photo, id): Photo => ({ ...photo, id })));
const withShown = shoots.chain((photos) =>
  fc.record({
    photos: fc.constant(photos),
    shown: fc.constantFrom(null, ...photos),
  }),
);
const isLike = (a: Photo, b: Photo) =>
  a.scene === b.scene && a.place === b.place;
const by = (shown: Photo | null) => ({
  sceneOf: ({ scene }: Photo) => scene,
  areAlike: (a: Photo, b: Photo) => a.place === b.place,
  qualityOf: ({ quality }: Photo) => quality,
  shown,
});

describe("photos that are to look alike", () => {
  it("are all of a scene that show the same, each of them once", async () => {
    await fc.assert(
      fc.property(withShown, ({ photos, shown }) => {
        const series = seriesOf(photos, by(shown));
        for (const { lead, others } of series) {
          expect(others.length).toBeGreaterThan(0);
          expect(others.every((photo) => isLike(photo, lead))).toBe(true);
        }
        const inSeries = series.flatMap(({ lead, others }) => [
          lead,
          ...others,
        ]);
        const alone = photos.filter(
          (photo) =>
            photos.filter((other) => isLike(photo, other)).length === 1,
        );
        expect(new Set([...inSeries, ...alone])).toEqual(new Set(photos));
        expect(inSeries.length + alone.length).toBe(photos.length);
      }),
    );
  });

  it("go by the one on screen, or else by the best", async () => {
    await fc.assert(
      fc.property(withShown, ({ photos, shown }) => {
        for (const { lead, others } of seriesOf(photos, by(shown))) {
          if (shown && isLike(lead, shown)) expect(lead).toBe(shown);
          else {
            const best = Math.max(...others.map(({ quality = -1 }) => quality));
            expect(lead.quality ?? -1).toBeGreaterThanOrEqual(best);
          }
        }
      }),
    );
  });
});

it("there is nothing to do only when all of it is switched off", () => {
  const off = {
    ...{ keepsBest: false, preset: null, matches: false },
    ...{ crops: false, exports: false },
  };
  expect(isIdle(off)).toBe(true);
  for (const some of [
    { keepsBest: true },
    { preset: "punchy" },
    { matches: true },
    { crops: true },
    { exports: true },
  ]) {
    expect(isIdle({ ...off, ...some })).toBe(false);
  }
  expect(isIdle(usualFinish)).toBe(false);
  expect(new Set(FinishParts).size).toBe(FinishParts.length);
});
