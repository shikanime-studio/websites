import type { Draft } from "./drafts";
import { anyAddedEffect } from "@shikanime-studio/images/testings/added-effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drafted, lastDraft, NotMaking, shownWith, undone } from "./drafts";

const draft: fc.Arbitrary<Draft> = fc.record({
  ...{ source: fc.string(), asked: fc.string(), said: fc.string() },
  tried: anyAddedEffect.map((effect) => ({
    ...{ _tag: "own" as const, id: effect.declaration.id, effect },
  })),
});
const making = fc
  .array(draft, { maxLength: 4 })
  .map((drafts) => drafts.reduce(drafted, NotMaking));

describe("the versions of an effect", () => {
  it("go back one at a time", async () => {
    await fc.assert(
      fc.property(making, draft, (before, next) => {
        const after = drafted(before, next);
        expect(lastDraft(after)).toBe(next);
        expect(undone(after)).toEqual(before);
      }),
    );
  });
});

describe("where the sliders are shown", () => {
  const values = fc.dictionary(fc.string(), fc.double({ noNaN: true }));

  it("is within every slider there is, and names no other", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, values, values, (effect, first, last) => {
        const { sliders } = effect.declaration;
        const shown = shownWith(effect, first, last);
        expect(Object.keys(shown)).toEqual(Object.keys(sliders));
        for (const [name, { min, max }] of Object.entries(sliders)) {
          expect(shown[name]).toBeGreaterThanOrEqual(min);
          expect(shown[name]).toBeLessThanOrEqual(max);
        }
      }),
    );
  });

  it("is where it was last wanted, and else where the slider starts", async () => {
    await fc.assert(
      fc.property(
        anyAddedEffect,
        fc.double({ min: 0, max: 1 }),
        (effect, at) => {
          const { sliders } = effect.declaration;
          const wanted = Object.fromEntries(
            Object.entries(sliders).map(([name, { min, max }]) => [
              name,
              Math.min(max, min + (max - min) * at),
            ]),
          );
          const starts = Object.fromEntries(
            Object.entries(sliders).map(([name, one]) => [name, one.default]),
          );
          fc.pre(Object.values(wanted).every(Number.isFinite));
          expect(shownWith(effect, {}, wanted)).toEqual(wanted);
          expect(shownWith(effect, {})).toEqual(starts);
        },
      ),
    );
  });
});
