import type { ModuleSettings } from "@shikanime-studio/images";
import type { EditAction } from "./edits-atoms";
import { everyColor } from "@shikanime-studio/images";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMasked, layersIn, stepsIn } from "./edit-graph";
import { createEdits, GlobalLayerId, systemStamp } from "./edits";
import {
  activeEditsAtom,
  areMarksShownAtom,
  editActionAtom,
  editedLayerAtom,
  glancedStepAtom,
  isCroppingAtom,
  isMaskShownAtom,
  isReshapingAtom,
  isRetouchingAtom,
  lookAtom,
  moduleLayerAtom,
  overlaysAtom,
  PhotoNodeId,
  pickModeAtom,
  pointedPresetAtom,
  pointedStepAtom,
  presetStepAtom,
  selectedLayerAtom,
  shownEditsAtom,
  shownUpToAtom,
  stackAtom,
} from "./edits-atoms";

function open() {
  const registry = makeRegistry();
  const edits = createEdits(systemStamp);
  registry.set(activeEditsAtom, { key: "photo", edits, saved: edits });
  const act = (action: EditAction) => registry.set(editActionAtom, action);
  return { registry, act };
}

const exposure = fc.integer({ min: 1, max: 20 }).map((value) => value / 10);
const action = fc.oneof(
  fc.record({
    ...{ _tag: fc.constant("adjust"), module: fc.constant("light") },
    ...{ param: fc.constant("exposure"), value: exposure },
  }),
  fc.record({
    _tag: fc.constant("addLayer"),
    kind: fc.constantFrom("linear", "radial", "whole"),
  }),
  fc.constantFrom({ _tag: "remove" }, { _tag: "select" }),
);

describe("editActionAtom", () => {
  it("changes the chosen step and no other, and always has one", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(action, fc.nat(9))), (list) => {
        const { registry, act } = open();
        const stack = () =>
          layersIn(registry.get(activeEditsAtom)!.edits.draft);
        for (const [now, index] of list) {
          const before = stack();
          const { id } = before[index % before.length]!;
          switch (now._tag) {
            case "remove":
              act({ _tag: "removeStep", id });
              break;
            case "select":
              act({ _tag: "select", id });
              expect(registry.get(selectedLayerAtom)!.id).toBe(id);
              break;
            case "addLayer":
              act(now);
              // A new overlay is the one to work on.
              expect(registry.get(selectedLayerAtom)).toBe(stack().at(-1));
              break;
            case "adjust":
              act(now);
              // Whatever is moved, only people add steps.
              expect(stack()).toHaveLength(before.length);
              for (const layer of stack()) {
                if (layer.id === registry.get(selectedLayerAtom)!.id) {
                  expect(layer.modules).toEqual({
                    light: { exposure: now.value },
                  });
                } else {
                  expect(before).toContain(layer);
                }
              }
          }
          expect(stack()).toContain(registry.get(selectedLayerAtom));
          expect(registry.get(overlaysAtom)).toHaveLength(stack().length);
        }
      }),
    );
  });

  it("keeps a step in hand while the photo is cropped or its lens corrected", async () => {
    const amount = fc.integer({ min: 1, max: 40 }).map((at) => at / 100);
    await fc.assert(
      fc.property(
        fc.constantFrom("linear" as const, "whole" as const, "brush" as const),
        fc.constantFrom(
          (value: number): EditAction => ({
            _tag: "crop",
            patch: { left: value },
          }),
          (value: number): EditAction => ({
            ...{ _tag: "adjust", module: "lens", param: "shade", value },
          }),
        ),
        amount,
        (kind, change, value) => {
          const { registry, act } = open();
          act({ _tag: "addLayer", kind });
          const { id } = registry.get(selectedLayerAtom)!;
          act(change(value));
          expect(registry.get(stackAtom)).toHaveLength(3);
          expect(registry.get(selectedLayerAtom)!.id).toBe(id);
        },
      ),
    );
  });

  it("goes on in the last step for the photo from one that takes no edits", async () => {
    const chosenOnes = fc.constantFrom<EditAction>(
      { _tag: "crop", patch: { left: 0.2 } },
      {
        ...{ _tag: "applyPreset", preset: "mono", name: "Mono", id: "p" },
        modules: { color: { saturation: -1 } },
      },
    );
    await fc.assert(
      fc.property(
        chosenOnes,
        fc.nat(3),
        fc.array(exposure, { minLength: 1, maxLength: 3 }),
        (make, more, values) => {
          const { registry, act } = open();
          const stack = () => layersIn(registry.get(stackAtom));
          for (let i = 0; i < more; i++)
            act({ _tag: "addLayer", kind: "whole" });
          const last = stack().at(-1)!;
          act(make);
          const made = stack().find(
            ({ modules }) => Object.keys(modules).length > 0,
          )!;
          act({ _tag: "select", id: made.id });
          // The sliders tell of the step that they will change.
          expect(registry.get(moduleLayerAtom("light"))!.id).toBe(last.id);
          const count = stack().length;
          for (const value of values) {
            act({ _tag: "adjust", module: "light", param: "exposure", value });
          }
          expect(stack()).toHaveLength(count);
          expect(stack()).toContain(made);
          expect(registry.get(selectedLayerAtom)).toMatchObject({
            id: last.id,
            modules: { light: { exposure: values.at(-1) } },
          });
        },
      ),
    );
  });

  it("leaves what is moved by hand out of the preset, which can go", async () => {
    const preset = fc.constantFrom("mono", "golden").map((id): EditAction => ({
      ...{ _tag: "applyPreset", preset: id, name: id },
      modules: { light: { exposure: -1 }, color: { saturation: -1 } },
    }));
    const move = exposure.map((value): EditAction => ({
      ...{ _tag: "adjust", module: "light", param: "exposure", value },
    }));
    await fc.assert(
      fc.property(
        fc.array(fc.oneof(preset, move), { maxLength: 6 }),
        (actions) => {
          const [mixed, plain] = [open(), open()];
          for (const now of actions) {
            mixed.act(now);
            if (now._tag !== "applyPreset") plain.act(now);
          }
          const isGiven = actions.some(({ _tag }) => _tag === "applyPreset");
          if (isGiven) mixed.act({ _tag: "removePreset" });
          const doneIn = ({ registry }: ReturnType<typeof open>) =>
            layersIn(registry.get(stackAtom)).map(({ modules }) => modules);
          expect(doneIn(mixed)).toEqual(doneIn(plain));
        },
      ),
    );
  });

  it("does nothing until the edits of the photo have loaded", () => {
    const registry = makeRegistry();
    registry.set(editActionAtom, { _tag: "addLayer", kind: "linear" });
    expect(registry.get(activeEditsAtom)).toBeNull();
    expect(registry.get(selectedLayerAtom)!.id).toBe(GlobalLayerId);
    expect(registry.get(overlaysAtom)).toHaveLength(1);
  });

  it("changes no overlay while a branch is chosen, unless told which", () => {
    const { registry, act } = open();
    const [module, param] = ["light", "exposure"];
    act({ _tag: "addSplit" });
    expect(registry.get(selectedLayerAtom)).toBeNull();
    const before = registry.get(activeEditsAtom);
    act({ _tag: "adjust", module, param, value: 1 });
    expect(registry.get(activeEditsAtom)).toBe(before);
    act({ _tag: "adjust", layer: GlobalLayerId, module, param, value: 1 });
    const [global] = layersIn(registry.get(activeEditsAtom)!.edits.draft);
    expect(global!.modules).toEqual({ light: { exposure: 1 } });
  });
});

describe("renaming a step", () => {
  it("takes any name that is no other step's, and not an empty one", async () => {
    const wanted = fc.oneof(fc.string(), fc.constantFrom("Global", "Radial 1"));
    await fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat(), wanted)), (names) => {
        const { registry, act } = open();
        for (const kind of ["radial", "linear"] as const) {
          act({ _tag: "addLayer", kind });
        }
        act({ _tag: "addSplit" });
        const steps = () => stepsIn(registry.get(stackAtom));
        for (const [index, name] of names) {
          const before = steps();
          const step = before[index % before.length]!;
          act({ _tag: "rename", id: step.id, name });
          const now = steps().find(({ id }) => id === step.id)!;
          const text = name.trim();
          expect(now.name.startsWith(text === "" ? step.name : text)).toBe(
            true,
          );
          const others = before.filter(({ id }) => id !== step.id);
          if (text && !others.some((one) => one.name === text)) {
            expect(now.name).toBe(text);
          }
          // Only its name is another.
          expect(steps().map((one) => ({ ...one, name: "" }))).toEqual(
            before.map((one) => ({ ...one, name: "" })),
          );
          const taken = steps().map((one) => one.name);
          expect(new Set(taken).size).toBe(taken.length);
        }
      }),
    );
  });
});

describe("moduleLayerAtom", () => {
  it("tells a module of its own changes, and of no others", () => {
    const { registry, act } = open();
    const told: string[] = [];
    for (const id of ["light", "color"]) {
      registry.subscribe(moduleLayerAtom(id), () => told.push(id));
    }
    const adjust = (module: string, param: string, value: number) =>
      act({ _tag: "adjust", module, param, value });
    // In one step, which keeps all that is done to its part of the photo.
    act({ _tag: "addLayer", kind: "radial" });
    told.splice(0);
    adjust("light", "exposure", 1);
    expect(told.splice(0)).toEqual(["light"]);
    adjust("color", "tint", 0.5);
    expect(told.splice(0)).toEqual(["color"]);
    const { id, picture } = registry.get(selectedLayerAtom)!;
    expect(registry.get(moduleLayerAtom("light"))).toEqual({
      ...{ id, picture },
      ...{ settings: { exposure: 1 }, shown: { exposure: 1 }, names: {} },
    });
    // Another step has settings of its own.
    act({ _tag: "select", id: GlobalLayerId });
    expect(told.splice(0).sort()).toEqual(["color", "light"]);
    expect(registry.get(moduleLayerAtom("light"))?.id).toBe(GlobalLayerId);
  });

  it("keeps the lens with the whole photo", () => {
    const { registry, act } = open();
    act({ _tag: "addLayer", kind: "radial" });
    expect(registry.get(moduleLayerAtom("lens"))?.id).toBe(GlobalLayerId);
    expect(registry.get(moduleLayerAtom("light"))?.id).not.toBe(GlobalLayerId);
  });
});

describe("pointing at a preset", () => {
  const amount = fc.integer({ min: -10, max: 10 }).map((value) => value / 10);
  const look = fc.record({
    light: fc.record({ exposure: amount, contrast: amount }),
  });
  const given = (modules: ModuleSettings): EditAction => ({
    ...{ _tag: "applyPreset", preset: "a", name: "A", modules },
  });
  const lightOf = ({ registry }: ReturnType<typeof open>) =>
    registry.get(moduleLayerAtom("light"))!;

  it("moves the sliders by what it does, and changes nothing", async () => {
    await fc.assert(
      fc.property(fc.array(action), look, look, (list, before, pointed) => {
        const photo = open();
        const { registry, act } = photo;
        act(given(before));
        for (const now of list) {
          if (now._tag === "adjust" || now._tag === "addLayer") act(now);
        }
        const saved = registry.get(activeEditsAtom);
        const { settings, shown } = lightOf(photo);
        expect(shown).toEqual(settings);

        registry.set(pointedPresetAtom, { modules: pointed });
        const { exposure: own = 0 } = settings;
        const { exposure, contrast } = pointed.light;
        const { shown: moved, settings: kept } = lightOf(photo);
        expect(kept).toEqual(settings);
        if (!isMasked(registry.get(editedLayerAtom)!)) {
          const { exposure: light = 0, contrast: strong = 0 } = moved;
          expect(light).toBeCloseTo(own + exposure);
          expect(strong).toBeCloseTo(contrast);
        } else {
          expect(moved).toEqual(settings);
        }
        expect(registry.get(activeEditsAtom)).toBe(saved);

        registry.set(pointedPresetAtom, "none");
        expect(lightOf(photo).shown).toEqual(settings);
        registry.set(pointedPresetAtom, null);
        expect(lightOf(photo).shown).toEqual(settings);
      }),
    );
  });

  it("leaves the sliders there once it is given, until it is left", async () => {
    await fc.assert(
      fc.property(look, look, (before, pointed) => {
        const photo = open();
        const { registry, act } = photo;
        act(given(before));
        registry.set(pointedPresetAtom, { modules: pointed });
        const { shown } = lightOf(photo);
        act(given(pointed));
        registry.set(pointedPresetAtom, "given");
        expect(lightOf(photo).shown).toEqual(shown);
        act({ _tag: "removePreset" });
        expect(lightOf(photo).shown).toEqual({});
      }),
    );
  });

  it("shows another preset in place of the chosen one", async () => {
    await fc.assert(
      fc.property(look, look, (before, pointed) => {
        const photo = open();
        const { registry, act } = photo;
        registry.set(pointedPresetAtom, { modules: pointed });
        const { shown } = lightOf(photo);
        registry.set(pointedPresetAtom, null);
        act(given(before));
        act({ _tag: "select", id: registry.get(presetStepAtom)!.id });
        registry.set(pointedPresetAtom, { modules: pointed });
        expect(lightOf(photo).shown).toEqual(shown);
        registry.set(pointedPresetAtom, "none");
        expect(lightOf(photo).shown).toEqual({});
      }),
    );
  });
});

describe("shownUpToAtom", () => {
  const doing = (registry: ReturnType<typeof open>["registry"]) =>
    registry.get(shownEditsAtom)!.overlays;

  it("leaves all edits out of the photo, and none of them is lost", async () => {
    await fc.assert(
      fc.property(fc.array(action), action, (list, next) => {
        const { registry, act } = open();
        const perform = (now: typeof next) => {
          const { id } = registry.get(stackAtom).at(-1)!;
          if (now._tag === "remove") act({ _tag: "removeStep", id });
          else if (now._tag === "select") act({ _tag: "select", id });
          else act(now);
        };
        for (const now of list) perform(now);
        const edited = doing(registry);
        const [edits, chosen] = [
          registry.get(activeEditsAtom),
          registry.get(selectedLayerAtom),
        ];
        registry.set(shownUpToAtom, PhotoNodeId);
        expect(doing(registry)).toEqual([]);
        expect(registry.get(activeEditsAtom)).toBe(edits);
        expect(registry.get(selectedLayerAtom)).toBe(chosen);
        registry.set(shownUpToAtom, null);
        expect(doing(registry)).toEqual(edited);

        // Whatever is done next is seen.
        registry.set(shownUpToAtom, PhotoNodeId);
        perform(next);
        expect(registry.get(shownUpToAtom)).toBeNull();
        expect(doing(registry)).toHaveLength(registry.get(stackAtom).length);
      }),
    );
  });

  it("gives way to a tool in hand, which works on the edited photo", () => {
    for (const tool of [isCroppingAtom, isRetouchingAtom, isReshapingAtom]) {
      const { registry } = open();
      registry.set(shownUpToAtom, PhotoNodeId);
      registry.set(tool, true);
      expect(registry.get(shownUpToAtom)).toBeNull();
      expect(doing(registry)).toHaveLength(1);
    }
    const { registry } = open();
    registry.set(shownUpToAtom, PhotoNodeId);
    registry.set(pickModeAtom, "replace");
    expect(registry.get(shownUpToAtom)).toBeNull();
    registry.set(shownUpToAtom, PhotoNodeId);
    expect(registry.get(pickModeAtom)).toBeNull();
  });
});

describe("isCroppingAtom", () => {
  it("lasts while the crop is what changes, and ends with any other edit", async () => {
    const cut = fc.integer({ min: 1, max: 40 }).map((value) => value / 100);
    await fc.assert(
      fc.property(fc.array(cut, { minLength: 1 }), action, (cuts, next) => {
        const { registry, act } = open();
        const chosen = () => registry.get(selectedLayerAtom)!.id;
        registry.set(isCroppingAtom, true);
        for (const left of cuts) act({ _tag: "crop", patch: { left } });
        // What was chosen stays so, and the crop is added after it.
        expect(chosen()).toBe(GlobalLayerId);
        const cropStep = registry.get(stackAtom).at(-1)!.id;
        act({ _tag: "select", id: cropStep });
        expect(registry.get(isCroppingAtom)).toBe(true);

        if (next._tag === "remove") act({ _tag: "removeStep", id: cropStep });
        else if (next._tag !== "select") act(next);
        else act({ _tag: "select", id: GlobalLayerId });
        expect(registry.get(isCroppingAtom)).toBe(false);
      }),
    );
  });
});

describe("lookAtom", () => {
  it("shows a step or a version for as long as it is looked at", async () => {
    await fc.assert(
      fc.property(fc.array(exposure, { minLength: 1 }), (values) => {
        const { registry, act } = open();
        for (const value of values) {
          act({ _tag: "addLayer", kind: "radial" });
          const module = "light";
          act({ _tag: "adjust", module, param: "exposure", value });
        }
        const shown = () => registry.get(shownEditsAtom)!;
        const before = shown();
        const stack = registry.get(stackAtom);
        for (const [index, { id }] of stack.entries()) {
          registry.set(lookAtom, { step: id });
          expect(shown().overlays).toEqual(before.overlays.slice(0, index + 1));
          expect(shown().maskOf).toBeUndefined();
          registry.set(lookAtom, { graph: stack.slice(0, index + 1) });
          expect(shown().overlays).toEqual(before.overlays.slice(0, index + 1));
          // Without a mouse, the same lasts until something is done.
          registry.set(lookAtom, null);
          registry.set(shownUpToAtom, id);
          expect(shown().overlays).toEqual(before.overlays.slice(0, index + 1));
          registry.set(shownUpToAtom, null);
        }
        registry.set(lookAtom, { step: "photo" });
        expect(shown().overlays).toEqual([]);
        registry.set(lookAtom, null);
        expect(shown()).toEqual(before);
        expect(registry.get(stackAtom)).toBe(stack);
      }),
    );
  });
});

describe("what a step covers", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const kinds = fc.constantFrom("linear", "radial", "brush", "people");

  it("is shown for a moment as it is set, and then while it is pointed at", async () => {
    await fc.assert(
      fc.property(kinds, kinds, exposure, (first, second, value) => {
        const { registry, act } = open();
        const shown = () => registry.get(shownEditsAtom)?.maskOf;
        registry.subscribe(shownEditsAtom, () => {});
        act({ _tag: "addLayer", kind: first, id: "one" });
        expect(shown()).toBe(1);
        vi.advanceTimersByTime(5000);
        expect(shown()).toBeUndefined();
        act({ _tag: "placeLayer", id: "one", area: second });
        expect(shown()).toBe(1);
        vi.advanceTimersByTime(5000);

        // A color is picked from the photo as it is, and then shown.
        act({ _tag: "placeLayer", id: "one", area: "range" });
        expect(shown()).toBeUndefined();
        const range = { ...everyColor, hue: 0.3, hueWidth: 0.1 };
        act({ _tag: "patchLayer", id: "one", patch: { range } });
        expect(shown()).toBe(1);
        vi.advanceTimersByTime(5000);
        act({ _tag: "placeLayer", id: "one", area: second });
        vi.advanceTimersByTime(5000);

        // What it does to the photo says more.
        act({ _tag: "adjust", module: "light", param: "exposure", value });
        act({ _tag: "placeLayer", id: "one", area: "range" });
        expect(shown()).toBeUndefined();

        registry.set(pointedStepAtom, "one");
        expect(shown()).toBe(1);
        registry.set(pointedStepAtom, null);
        expect(shown()).toBeUndefined();
        // A finger can't rest on it.
        registry.set(glancedStepAtom, "one");
        expect(shown()).toBe(1);
        vi.advanceTimersByTime(5000);
        expect(shown()).toBeUndefined();
      }),
    );
  });
});

describe("areMarksShownAtom", () => {
  const areas = fc.constantFrom("linear", "radial", "brush", "people");
  const shownMask = (registry: ReturnType<typeof open>["registry"]) =>
    registry.get(shownEditsAtom)?.maskOf;

  it("puts the mask away with all else, and brings it back", async () => {
    await fc.assert(
      fc.property(areas, fc.boolean(), (kind, isKept) => {
        const { registry, act } = open();
        act({ _tag: "addLayer", kind, id: "one" });
        act({ _tag: "adjust", module: "light", param: "exposure", value: 1 });
        registry.set(glancedStepAtom, null);
        registry.set(isMaskShownAtom, isKept);
        registry.set(areMarksShownAtom, false);
        expect(registry.get(isMaskShownAtom)).toBe(false);
        registry.set(pointedStepAtom, "one");
        expect(shownMask(registry)).toBeUndefined();
        registry.set(pointedStepAtom, null);
        registry.set(areMarksShownAtom, true);
        expect(registry.get(isMaskShownAtom)).toBe(isKept);

        // To ask for the mask is to ask for what is drawn.
        registry.set(areMarksShownAtom, false);
        registry.set(isMaskShownAtom, true);
        expect(registry.get(areMarksShownAtom)).toBe(true);
        expect(shownMask(registry)).toBe(1);
      }),
    );
  });

  const use = fc.oneof(
    fc.record({
      _tag: fc.constantFrom("show" as const, "heal" as const),
      isOn: fc.boolean(),
    }),
    fc.record({ _tag: fc.constant("slide" as const), isOn: fc.boolean() }),
    fc.record({
      _tag: fc.constant("add" as const),
      kind: fc.constantFrom("whole", "linear", "radial", "brush", "people"),
    }),
  );

  it("comes back for a new area or the tool for spots, and for nothing else", async () => {
    await fc.assert(
      fc.property(fc.array(use), (uses) => {
        const { registry, act } = open();
        registry.get(areMarksShownAtom);
        let [areShown, isHealing] = [true, false];
        for (const now of uses) {
          switch (now._tag) {
            case "show":
              registry.set(areMarksShownAtom, now.isOn);
              areShown = now.isOn;
              break;
            case "heal":
              registry.set(isRetouchingAtom, now.isOn);
              if (now.isOn && !isHealing) areShown = true;
              isHealing = now.isOn;
              break;
            case "slide":
              act({
                ...({ _tag: "adjust", module: "light" } as const),
                ...{ param: "exposure", value: now.isOn ? 1 : 0.5 },
              });
              break;
            case "add":
              act({ _tag: "addLayer", kind: now.kind });
              if (now.kind !== "whole") areShown = true;
          }
          expect(registry.get(areMarksShownAtom)).toBe(areShown);
        }
      }),
    );
  });
});
