import type { RenderPlugin } from "@shikanime-studio/images";
import type { DraftCommand } from "./edit-commands";
import type { PhotoEdits } from "./edits";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { run } from "./edit-commands";
import { isMasked, layersIn } from "./edit-graph";
import { createEdits, GlobalLayerId, systemStamp } from "./edits";
import { isPhotoPart } from "./photo-parts";
import { presetStepOf } from "./preset-step";
import {
  editedStep,
  heldSettings,
  lastForPhoto,
  onItsStep,
  pieceOf,
  stepFor,
} from "./transactions";

/** Those that are for a step, rather than for the photo as it was taken. */
const setting = fc
  .constantFrom(
    ...plugins
      .filter(({ kind }) => kind !== "lens" && kind !== "frame")
      .flatMap((plugin) =>
        Object.keys(plugin.params).map((param) => ({ plugin, param })),
      ),
  )
  .chain(({ plugin, param }) => {
    const { min, max, default: usual } = plugin.params[param]!;
    return fc
      .double({ min, max, noNaN: true })
      .filter((value) => value !== usual)
      .map((value) => ({ plugin, param, value: value + 0 }));
  });

const start = () => createEdits(systemStamp);
const runEach = (edits: PhotoEdits, commands: readonly DraftCommand[]) =>
  commands.reduce(
    (now, command) => Result.getOrThrow(run(now, command, systemStamp)),
    edits,
  );

describe("pieceOf", () => {
  it("puts each parameter in one piece, which they all name", () => {
    for (const plugin of plugins) {
      for (const param of Object.keys(plugin.params)) {
        const piece = pieceOf(plugin, param);
        expect(piece.params).toContain(param);
        expect(piece.name).not.toBe("");
        for (const other of piece.params) {
          expect(pieceOf(plugin, other)).toEqual(piece);
        }
      }
    }
  });

  it("has the points of a curve, and the sliders that move it too", () => {
    for (const plugin of plugins.filter(({ apart }) => apart)) {
      for (const control of plugin.controls ?? []) {
        if (control.kind !== "points") continue;
        const [point] = control.points;
        for (const { param } of control.over.points) {
          expect(pieceOf(plugin, param)).toEqual(pieceOf(plugin, point!.x));
        }
        // On its own, in a step without the curve, it would do nothing.
        expect(pieceOf(plugin, control.strength)).toEqual(
          pieceOf(plugin, point!.x),
        );
      }
    }
  });

  it("keeps a limit of the curves with its softness", () => {
    const curve = plugins.find(({ id }) => id === "curve")!;
    const { params } = pieceOf(curve, "whiteSoftness");
    expect(params).toContain("whiteLimit");
    expect(params).not.toContain("allStrength");
  });
});

const onGlobal = (
  { plugin, param }: { plugin: RenderPlugin; param: string },
  value: number,
): DraftCommand => ({
  ...{ _tag: "adjust", layer: GlobalLayerId, module: plugin.id },
  ...{ param, value },
});

describe("onItsStep", () => {
  it("adds no step, and has each setting in one place", async () => {
    await fc.assert(
      fc.property(
        fc.array(setting, { minLength: 1 }),
        fc.array(setting, { minLength: 1 }),
        (first, then) => {
          let edits = start();
          const move = (settings: typeof first) => {
            for (const one of settings) {
              const command = onGlobal(one, one.value);
              edits = runEach(edits, [onItsStep(edits.draft, command)]);
            }
          };
          move(first);
          expect(edits.draft).toHaveLength(1);
          edits = runEach(edits, [{ _tag: "addLayer", kind: "whole" }]);
          move(then);
          expect(edits.draft).toHaveLength(2);
          // Of each parameter, what was asked last is what there is.
          const asked = new Map(
            [...first, ...then].map(
              (one) => [`${one.plugin.id} ${one.param}`, one] as const,
            ),
          );
          for (const { plugin, param, value } of asked.values()) {
            const found = layersIn(edits.draft).flatMap(({ modules }) => {
              const there = modules[plugin.id]?.[param];
              return there === undefined ? [] : [there];
            });
            expect(found).toEqual([value]);
          }
        },
      ),
    );
  });
});

describe("a photo with a preset", () => {
  it("keeps it as it is, whatever is moved without naming a step", async () => {
    await fc.assert(
      fc.property(
        fc.array(setting, { minLength: 1, maxLength: 6 }),
        fc.array(setting, { minLength: 1, maxLength: 6 }),
        (ofPreset, moves) => {
          const modules: Record<string, Record<string, number>> = {};
          for (const { plugin, param, value } of ofPreset) {
            modules[plugin.id] = { ...modules[plugin.id], [param]: value };
          }
          const given = runEach(start(), [
            { _tag: "applyPreset", preset: "own", name: "Own", modules },
          ]);
          const preset = presetStepOf(given.draft);
          expect(preset).toBeDefined();
          let edits = given;
          for (const { plugin, param, value } of moves) {
            // Where the slider is, as told to who names no step.
            const { [param]: held } = heldSettings(edits.draft, plugin);
            const own = layersIn(edits.draft).filter((step) => step !== preset);
            const isMoved = own.some(
              (step) => step.modules[plugin.id]?.[param] !== undefined,
            );
            expect(held !== undefined).toBe(isMoved);
            const command: DraftCommand = {
              _tag: "adjust",
              layer: GlobalLayerId,
              module: plugin.id,
              param,
              value,
            };
            edits = runEach(edits, [onItsStep(edits.draft, command)]);
            expect(presetStepOf(edits.draft)).toEqual(preset);
          }
        },
      ),
    );
  });
});

/** A step of each kind that takes no edits, and those that do. */
const node = fc.constantFrom<readonly DraftCommand[]>(
  [{ _tag: "addLayer", kind: "whole" }],
  [{ _tag: "addLayer", kind: "radial" }],
  [{ _tag: "crop", patch: { left: 0.1 } }],
  [{ _tag: "applyPreset", preset: "own", name: "Own", modules: {} }],
);

describe("stepFor", () => {
  it("is the chosen step for all tools, unless that can't take edits", async () => {
    await fc.assert(
      fc.property(fc.array(node), fc.nat(), setting, (nodes, at, moved) => {
        const { draft } = runEach(start(), nodes.flat());
        const steps = layersIn(draft);
        const chosen = steps[at % steps.length]!;
        const id = stepFor(draft, chosen, moved.plugin.id);
        const step = steps.find((one) => one.id === id)!;
        const isFixed = chosen.preset !== undefined || isPhotoPart(chosen);
        expect(step === chosen).toBe(!isFixed);
        expect(step).toBe(editedStep(draft, chosen));
        expect(step.preset).toBeUndefined();
        expect(isPhotoPart(step)).toBe(false);
        // A mask is never taken for the whole photo.
        if (isFixed) expect(step).toBe(lastForPhoto(draft));
        expect(isMasked(step)).toBe(!isFixed && isMasked(chosen));
      }),
    );
  });

  it("leaves the lens and the crop to the photo, whatever is chosen", () => {
    const { draft } = runEach(start(), [{ _tag: "addLayer", kind: "radial" }]);
    for (const { id, kind } of plugins) {
      if (kind !== "lens" && kind !== "frame") continue;
      expect(stepFor(draft, layersIn(draft)[1]!, id)).toBe(GlobalLayerId);
    }
  });
});
