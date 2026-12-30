import type { ModuleSettings } from "@shikanime-studio/images";
import type { DraftCommand } from "./edit-commands";
import type { Layer } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { everyColor } from "@shikanime-studio/images";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { run } from "./edit-commands";
import { layersIn } from "./edit-graph";
import { createEdits, globalLayer, GlobalLayerId, systemStamp } from "./edits";
import { presetStepOf } from "./preset-step";
import {
  adjusting,
  applying,
  heldSettings,
  hosting,
  onItsStep,
  pieceOf,
} from "./transactions";

const { id: newId } = systemStamp;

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
const last = ({ draft }: PhotoEdits) => layersIn(draft).at(-1)!;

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

describe("onItsStep", () => {
  it("has one step for each thing that is moved, whatever else is moved", async () => {
    await fc.assert(
      fc.property(fc.array(setting, { minLength: 1 }), (settings) => {
        let edits = start();
        for (const { plugin, param, value } of settings) {
          const command = {
            ...({ _tag: "adjust", layer: GlobalLayerId } as const),
            ...{ module: plugin.id, param, value },
          };
          edits = runEach(edits, onItsStep(edits.draft, command, newId));
        }
        const pieces = settings.map(
          ({ plugin, param }) =>
            `${plugin.id} ${pieceOf(plugin, param).params.join()}`,
        );
        expect(edits.draft[0]).toEqual(globalLayer);
        expect(edits.draft).toHaveLength(1 + new Set(pieces).size);
        // Of each parameter, what was asked last is what there is.
        const asked = new Map(
          settings.map(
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
      }),
    );
  });

  it("goes on in an edit of an earlier Fade, which is in the first step", () => {
    const before = runEach(start(), [
      {
        ...({ _tag: "adjust", layer: GlobalLayerId, module: "light" } as const),
        ...{ param: "exposure", value: 1 },
      },
    ]);
    const command = {
      ...({ _tag: "adjust", layer: GlobalLayerId, module: "light" } as const),
      ...{ param: "exposure", value: 2 },
    };
    expect(onItsStep(before.draft, command, newId)).toEqual([command]);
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
            edits = runEach(edits, onItsStep(edits.draft, command, newId));
            expect(presetStepOf(edits.draft)).toEqual(preset);
          }
        },
      ),
    );
  });
});

describe("adjusting", () => {
  it("makes one step of a drag, however often it moves", async () => {
    await fc.assert(
      fc.property(
        setting,
        fc.array(fc.double({ min: 0.01, max: 0.99, noNaN: true })),
        ({ plugin, param, value }, drag) => {
          const { min, max, default: usual } = plugin.params[param]!;
          const between = drag
            .map((part) => min + (max - min) * part)
            .filter((now) => now !== usual);
          let edits = start();
          for (const now of [...between, value]) {
            const set = { module: plugin.id, param, value: now };
            edits = runEach(edits, adjusting(last(edits), set, newId));
          }
          expect(edits.draft).toHaveLength(2);
          expect(edits.draft[0]).toEqual(globalLayer);
          expect(last(edits)).toMatchObject({
            name: pieceOf(plugin, param).name,
            modules: { [plugin.id]: { [param]: value } },
          });
        },
      ),
    );
  });

  it("makes a step for each piece, after the one before", async () => {
    await fc.assert(
      fc.property(fc.array(setting, { maxLength: 6 }), (settings) => {
        let edits = start();
        let expected = 0;
        let before = "";
        for (const { plugin, param, value } of settings) {
          const set = { module: plugin.id, param, value };
          edits = runEach(edits, adjusting(last(edits), set, newId));
          const { params } = pieceOf(plugin, param);
          const piece = `${plugin.id} ${params.join()}`;
          if (piece !== before) expected++;
          before = piece;
          expect(edits.draft).toHaveLength(1 + expected);
        }
      }),
    );
  });

  it("takes its step away again once it is back where it was", async () => {
    await fc.assert(
      fc.property(setting, ({ plugin, param, value }) => {
        const set = { module: plugin.id, param, value };
        const usual = plugin.params[param]!.default;
        const back = { ...set, value: usual };
        const edits = start();
        const moved = runEach(edits, adjusting(last(edits), set, newId));
        const undone = runEach(moved, adjusting(last(moved), back, newId));
        expect(undone.draft).toEqual(edits.draft);
        // One that someone gave a name is theirs, and stays.
        const { id } = last(moved);
        const named = runEach(moved, [
          { _tag: "patchLayer", id, patch: { name: "Mine" } },
        ]);
        const kept = runEach(named, adjusting(last(named), back, newId));
        expect(last(kept)).toMatchObject({ id, name: "Mine" });
        // And there is nothing to do where nothing moved.
        expect(adjusting(globalLayer, back, newId)).toEqual([]);
      }),
    );
  });

  it("keeps all that is done to a part of the photo in its step", async () => {
    const part = fc.constantFrom<Partial<Layer>>(
      { mask: { kind: "brush", strokes: [], inverted: false } },
      { range: everyColor },
    );
    await fc.assert(
      fc.property(part, fc.array(setting), (own, settings) => {
        const edits = start();
        const masked: Layer = { ...globalLayer, id: "m", name: "M", ...own };
        let now: PhotoEdits = { ...edits, draft: [...edits.draft, masked] };
        for (const { plugin, param, value } of settings) {
          const set = { module: plugin.id, param, value };
          now = runEach(now, adjusting(last(now), set, newId));
        }
        expect(layersIn(now.draft).map(({ id }) => id)).toEqual([
          ...[GlobalLayerId, "m"],
        ]);
      }),
    );
  });
});

/** Each setting in a step of its own, a piece never in two. */
const looks = fc
  .uniqueArray(setting, {
    maxLength: 6,
    selector: ({ plugin, param }) =>
      `${plugin.id} ${pieceOf(plugin, param).params.join()}`,
  })
  .map((settings) =>
    settings.map(({ plugin, param, value }): ModuleSettings => ({
      [plugin.id]: { [param]: value },
    })),
  );

describe("applying", () => {
  it("adds a look as a step", async () => {
    await fc.assert(
      fc.property(looks, (settings) => {
        const modules: ModuleSettings = Object.assign({}, ...settings);
        const edits = start();
        const looked = runEach(
          edits,
          applying(last(edits), modules, "Look", newId),
        );
        expect(looked.draft).toHaveLength(2);
        expect(last(looked)).toMatchObject({ name: "Look", modules });
      }),
    );
  });
});

describe("hosting", () => {
  it("has one step for the picture of a plugin", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...plugins), (plugin) => {
        const first = hosting(globalLayer, plugin, newId);
        const edits = runEach(start(), first.commands);
        expect(last(edits)).toMatchObject({
          ...{ id: first.id, name: plugin.label },
        });
        expect(hosting(last(edits), plugin, newId)).toEqual({
          ...{ id: first.id, commands: [] },
        });
      }),
    );
  });
});
