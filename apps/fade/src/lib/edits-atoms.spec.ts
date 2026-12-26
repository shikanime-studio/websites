import type { EditAction } from "./edits-atoms";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { layersIn } from "./edit-graph";
import { createEdits, GlobalLayerId, systemStamp } from "./edits";
import {
  activeEditsAtom,
  editActionAtom,
  overlaysAtom,
  selectedLayerAtom,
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
    kind: fc.constantFrom("linear", "radial"),
  }),
  fc.constantFrom({ _tag: "remove" }, { _tag: "select" }),
);

describe("editActionAtom", () => {
  it("edits the selected overlay only, and always has one", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(action, fc.nat(9))), (list) => {
        const { registry, act } = open();
        const stack = () => layersIn(registry.get(activeEditsAtom)!.edits.draft);
        for (const [now, index] of list) {
          const before = stack();
          const { id: selected } = registry.get(selectedLayerAtom)!;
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
              for (const layer of stack()) {
                if (layer.id === selected) {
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
