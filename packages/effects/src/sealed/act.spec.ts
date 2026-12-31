import type { ActionRequest } from "../added-action";
import type { Slider } from "../slider";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import gradualEdits from "../../listed/gradualEdits/action.ts?raw";
import { effectExamples } from "../examples";
import { anyName, anyRequest, anySettings } from "../testings/added-action";
import { actionIn, changesOf } from "./server";

/** An action that does this. */
const written = (run: string, more: object = {}) =>
  `import { EditAction } from "fade";
export default EditAction.make({
  ...${JSON.stringify({ id: "mine", label: "Mine", ...more })},
  run: ${run},
});
`;

const changesBy = (source: string, request: ActionRequest) =>
  Effect.runSync(changesOf(source, request));
const problemBy = (source: string, request: ActionRequest) =>
  Effect.runSync(Effect.flip(changesOf(source, request)));

describe("changesOf", () => {
  it("gives an action the settings and sliders, and what it says back", async () => {
    await fc.assert(
      fc.property(anyRequest, (request) => {
        const same = written(
          "({ photos }) => photos.map((one) => one.settings)",
        );
        expect(changesBy(same, request)).toEqual(
          request.photos.map(({ settings }) => settings),
        );
        const told = written(
          "({ photos, sliders }) => photos.map(() => ({ told: sliders }))",
        );
        expect(changesBy(told, request)).toEqual(
          request.photos.map(() => ({ told: request.sliders })),
        );
      }),
    );
  });

  it("changes nothing on a photo that it says nothing of", async () => {
    await fc.assert(
      fc.property(anyRequest, fc.nat(), (request, at) => {
        const left = at % request.photos.length;
        const source = written(
          `({ photos }) => photos.map((_, at) => at === ${left} ? undefined : { light: { exposure: at } })`,
        );
        expect(changesBy(source, request)).toEqual(
          request.photos.map((_, place) =>
            place === left ? {} : { light: { exposure: place } },
          ),
        );
      }),
    );
  });

  it("takes only a list of numbers by name, with one entry a photo", async () => {
    await fc.assert(
      fc.property(
        anyRequest,
        fc.constantFrom(
          "() => 1",
          "() => ({})",
          "() => undefined",
          "({ photos }) => [...photos, ...photos]",
          "({ photos }) => photos.map(() => 1)",
          "({ photos }) => photos.map(() => ({ light: 1 }))",
          '({ photos }) => photos.map(() => ({ light: { exposure: "1" } }))',
          "({ photos }) => photos.map(() => ({ light: { exposure: 1 / 0 } }))",
          "({ photos }) => photos.map(() => ({ light: { exposure: 0 / 0 } }))",
          "({ photos }) => photos.map(() => ({ light: { toString: 1 } }))",
        ),
        (request, run) => {
          expect(problemBy(written(run), request).kind).toBe("shape");
        },
      ),
    );
  });

  it("reaches nothing, and ends", async () => {
    await fc.assert(
      fc.property(
        anyRequest,
        fc.constantFrom(
          "() => fetch('https://never.test')",
          "() => globalThis.document",
          "({ photos }) => photos.constructor.constructor('return 1')()",
          "() => { while (true) {} }",
        ),
        (request, run) => {
          expect(problemBy(written(run), request).kind).toMatch(/failed|slow/);
        },
      ),
      { numRuns: 12 },
    );
  });
});

describe("actionIn", () => {
  it("says what the action says of itself, and never starts it", async () => {
    const slider: Slider = {
      label: "A",
      default: 0,
      min: 0,
      max: 1,
      step: 0.1,
    };
    await fc.assert(
      fc.property(
        fc.record(
          {
            id: anyName,
            sliders: fc.dictionary(anyName, fc.constant(slider)),
            fewest: fc.integer({ min: 1, max: 1000 }),
          },
          { requiredKeys: ["id"] },
        ),
        (said) => {
          const source = written("() => nothingLikeThis()", said);
          expect(Effect.runSync(actionIn(source))).toEqual({
            label: "Mine",
            ...said,
          });
        },
      ),
    );
  });

  it("takes no effect, and nothing that is wrong about itself", () => {
    const wrong = [
      ...Object.values(effectExamples),
      written("1"),
      written("() => []", { fewest: 0 }),
      written("() => []", { id: "constructor" }),
      "export default 1;",
    ];
    for (const source of wrong) {
      const problem = Effect.runSync(Effect.flip(actionIn(source)));
      expect(problem.kind).toBe("shape");
    }
  });
});

describe("the example", () => {
  it("leads in equal steps from the first photo to the last", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 12 }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        anySettings,
        (count, first, last, other) => {
          const settings = (exposure: number) => ({ light: { exposure } });
          const photos = Array.from({ length: count }, (_, place) => ({
            settings:
              place === 0
                ? settings(first)
                : place === count - 1
                  ? settings(last)
                  : other,
          }));
          const changes = changesBy(gradualEdits, { photos, sliders: {} });
          expect(changes[0]).toEqual({});
          expect(changes.at(-1)).toEqual({});
          changes.slice(1, -1).forEach((change, index) => {
            const way = (index + 1) / (count - 1);
            expect(change.light?.exposure).toBeCloseTo(
              first + (last - first) * way,
            );
          });
        },
      ),
    );
  });

  it("is an action", () => {
    expect(Exit.isSuccess(Effect.runSyncExit(actionIn(gradualEdits)))).toBe(
      true,
    );
  });
});
