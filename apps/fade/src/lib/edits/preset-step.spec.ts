import type { ModuleSettings } from "@shikanime-studio/images";
import type { DraftCommand } from "./edit-commands";
import type { PhotoEdits, Stamp } from "./edits";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { runAll } from "./edit-commands";
import { drawnGraph, layersIn, stepsIn } from "./edit-graph";
import { createEdits, GlobalLayerId } from "./edits";
import { presetLookOf, presetStepOf, withPreset } from "./preset-step";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `id-${count++}`, now: () => count };
}

const setting = fc
  .constantFrom(
    ...plugins.flatMap(({ id, params }) =>
      Object.entries(params).map(([param, spec]) => ({ id, param, spec })),
    ),
  )
  .chain(({ id, param, spec: { min, max } }) =>
    fc.constantFrom(min, max).map((value) => ({ id, param, value })),
  );
const modules: fc.Arbitrary<ModuleSettings> = fc
  .array(setting, { minLength: 1, maxLength: 5 })
  .map((all) =>
    Object.fromEntries(
      all.map(({ id }) => [
        id,
        Object.fromEntries(
          all
            .filter((one) => one.id === id)
            .map(({ param, value }) => [param, value]),
        ),
      ]),
    ),
  );
const preset = fc.record({
  _tag: fc.constant("applyPreset" as const),
  preset: fc.constantFrom("mono", "golden", "mine"),
  name: fc.constantFrom("Mono", "Golden"),
  modules,
});

/** What someone does by hand, on the whole photo and in a step of its own. */
const byHand: fc.Arbitrary<DraftCommand> = fc.oneof(
  setting.map(({ id, param, value }) => ({
    ...{ _tag: "adjust" as const, layer: GlobalLayerId },
    ...{ module: id, param, value },
  })),
  fc.constant({
    ...{ _tag: "addLayer" as const, kind: "brush" as const },
    mask: { kind: "brush" as const, strokes: [] as never[], inverted: false },
  }),
);

const tryAll = (commands: readonly DraftCommand[]) => {
  const stamp = stamps();
  return runAll(createEdits(stamp), commands, {}, stamp);
};
const after = (commands: readonly DraftCommand[]): PhotoEdits =>
  Result.getOrThrow(tryAll(commands));
const othersOf = ({ draft }: PhotoEdits) =>
  stepsIn(draft)
    .filter((step) => !("preset" in step))
    // A later step has another number once there is one more before it.
    .map((step) => ({ ...step, id: "", name: "" }));

describe("the preset of a photo", () => {
  it("is the last one given, and leaves all else as it was", async () => {
    await fc.assert(
      fc.property(
        fc.array(byHand, { maxLength: 4 }),
        fc.array(preset, { minLength: 1, maxLength: 4 }),
        fc.array(byHand, { maxLength: 4 }),
        (before, presets, later) => {
          const plain = after([...before, ...later]);
          const edited = after([...before, ...presets, ...later]);
          const last = presets.at(-1)!;
          expect(presetStepOf(edited.draft)).toMatchObject({
            ...{ preset: last.preset, name: last.name, opacity: 1 },
            modules: presetLookOf(last.modules),
          });
          expect(othersOf(edited)).toEqual(othersOf(plain));
          expect(
            layersIn(edited.draft).filter((step) => step.preset !== undefined),
          ).toHaveLength(1);
          // Under all that was done by hand, so that it stays on top.
          expect(stepsIn(edited.draft)[1]).toBe(presetStepOf(edited.draft));

          const taken = after([
            ...[...before, ...presets, ...later],
            { _tag: "removePreset" },
          ]);
          expect(othersOf(taken)).toEqual(othersOf(plain));
          expect(presetStepOf(taken.draft)).toBe(undefined);
        },
      ),
    );
  });

  it("is as strong as it is set, until there is another", async () => {
    await fc.assert(
      fc.property(
        ...[preset, preset, fc.double({ min: 0, max: 1, noNaN: true })],
        (first, second, strength) => {
          const set = { _tag: "setPresetStrength" as const, strength };
          const strengthOf = (commands: readonly DraftCommand[]) =>
            presetStepOf(after(commands).draft)?.opacity;
          expect(strengthOf([first, set])).toBe(strength);
          expect(strengthOf([first, set, second])).toBe(1);
        },
      ),
    );
  });

  it("is refused a strength while there is none, or out of range", async () => {
    await fc.assert(
      fc.property(
        preset,
        fc.integer({ min: -2, max: 3 }),
        (given, strength) => {
          const set = { _tag: "setPresetStrength" as const, strength };
          const isDone = (commands: readonly DraftCommand[]) =>
            Result.isSuccess(tryAll(commands));
          expect(isDone([set])).toBe(false);
          expect(isDone([{ _tag: "removePreset" }])).toBe(false);
          expect(isDone([given, set])).toBe(strength >= 0 && strength <= 1);
        },
      ),
    );
  });
});

describe("withPreset", () => {
  it("shows what giving or taking it would do", async () => {
    await fc.assert(
      fc.property(
        fc.array(byHand, { maxLength: 4 }),
        fc.option(preset, { nil: null }),
        preset,
        (before, had, next) => {
          const now = [...before, ...(had ? [had] : [])];
          const { draft } = after(now);
          expect(drawnGraph(withPreset(draft, next))).toEqual(
            drawnGraph(after([...now, next]).draft),
          );
          expect(drawnGraph(withPreset(draft, null))).toEqual(
            drawnGraph(after(before).draft),
          );
        },
      ),
    );
  });
});
