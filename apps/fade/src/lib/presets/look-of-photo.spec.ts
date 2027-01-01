import type { DraftCommand } from "../edits/edit-commands";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { runAll } from "../edits/edit-commands";
import { createEdits, globalLayer, GlobalLayerId } from "../edits/edits";
import { presetLookOf } from "../edits/preset-step";
import { pieceOf } from "../edits/transactions";
import { plugins } from "../plugins/plugins";
import { lookOfPhoto } from "./look-of-photo";

/** Any slider, on one of its steps. */
const setting = fc
  .constantFrom(
    ...plugins.flatMap(({ id, params }) =>
      Object.entries(params).map(([param, spec]) => ({ id, param, spec })),
    ),
  )
  .chain(({ id, param, spec }) =>
    fc
      .nat(Math.floor((spec.max - spec.min) / spec.step))
      .map((steps) => Number((spec.min + steps * spec.step).toFixed(4)))
      .map((value) => ({ id, param, spec, value })),
  );

type Setting = typeof setting extends fc.Arbitrary<infer T> ? T : never;
const setOn = (layer: string, { id, param, value }: Setting): DraftCommand => ({
  ...{ _tag: "adjust", layer, module: id, param, value },
});
const lookAfter = (commands: readonly DraftCommand[]) => {
  let count = 0;
  const stamp = { id: () => `id-${count++}`, now: () => 0 };
  const edits = Result.getOrThrow(
    runAll(createEdits(stamp), commands, {}, stamp),
  );
  return lookOfPhoto(edits.draft);
};
const modulesOf = ({ id, param, value }: Setting) => ({
  [id]: { [param]: value },
});

describe("the look of a photo", () => {
  it("has what was moved, except what is of this photo only", async () => {
    await fc.assert(
      fc.property(setting, (one) => {
        const isMoved = one.value !== one.spec.default;
        expect(lookAfter([setOn(GlobalLayerId, one)])).toEqual(
          isMoved ? presetLookOf(modulesOf(one)) : {},
        );
      }),
    );
  });

  it("puts together what each step does", async () => {
    // A piece is what one step holds, such as a curve.
    const apart = fc.uniqueArray(setting, {
      maxLength: 6,
      selector: ({ id, param }) => {
        const plugin = plugins.find((one) => one.id === id)!;
        return `${id} ${pieceOf(plugin, param).params.join()}`;
      },
    });
    await fc.assert(
      fc.property(apart, (all) => {
        // The crop and the lens are of the photo, and in no other step.
        const settings = all.filter(
          ({ id }) => id in presetLookOf({ [id]: {} }),
        );
        const added = settings.flatMap((one, index): DraftCommand[] => [
          { _tag: "addLayer", kind: "whole", id: `${index}` },
          setOn(`${index}`, one),
        ]);
        const inOne = settings.map((one) => setOn(GlobalLayerId, one));
        expect(lookAfter(added)).toEqual(lookAfter(inOne));
      }),
    );
  });

  it("leaves out what a mask is for", async () => {
    const mask = { kind: "brush", strokes: [], inverted: false } as const;
    await fc.assert(
      fc.property(setting, setting, (whole, part) => {
        // A lens can only be corrected for the whole photo.
        fc.pre(part.id in presetLookOf(modulesOf(part)));
        const before = [setOn(GlobalLayerId, whole)];
        const added = { _tag: "addLayer", kind: "brush", mask } as const;
        expect(
          lookAfter([...before, { ...added, id: "part" }, setOn("part", part)]),
        ).toEqual(lookAfter(before));
      }),
    );
  });

  it("leaves out what is hidden", async () => {
    await fc.assert(
      fc.property(setting, setting, (whole, hidden) => {
        const before = [setOn(GlobalLayerId, whole)];
        const given = { _tag: "applyPreset", preset: "a", name: "A" } as const;
        const patch = { visible: false };
        expect(
          lookAfter([
            ...before,
            { ...given, id: "a", modules: modulesOf(hidden) },
            { _tag: "patchLayer", id: "a", patch },
          ]),
        ).toEqual(lookAfter(before));
      }),
    );
  });

  it("is within the range of each slider, however many steps add up", async () => {
    await fc.assert(
      fc.property(fc.array(setting, { minLength: 1, maxLength: 5 }), (all) => {
        const commands = all.flatMap((one, index): DraftCommand[] => [
          {
            ...{ _tag: "applyPreset", preset: "a", name: "A", id: "a" },
            modules: modulesOf(one),
          },
          ...(index === 0 ? [setOn(GlobalLayerId, one)] : []),
        ]);
        for (const [id, settings] of Object.entries(lookAfter(commands))) {
          const { params } = plugins.find((plugin) => plugin.id === id)!;
          for (const [param, value] of Object.entries(settings)) {
            const { min, max } = params[param]!;
            expect(value).toBeGreaterThanOrEqual(min);
            expect(value).toBeLessThanOrEqual(max);
          }
        }
      }),
    );
  });

  it("has points where they were put, however much its step shows", async () => {
    const share = fc.integer({ min: 1, max: 100 }).map((value) => value / 100);
    await fc.assert(
      fc.property(share, share, (opacity, place) => {
        fc.pre(place !== 0.25);
        const settings = { byLightShadowsAt: place };
        const layer = { ...globalLayer, modules: { saturation: settings } };
        expect(lookOfPhoto([{ ...layer, opacity }])).toEqual({
          saturation: settings,
        });
      }),
    );
  });
});
