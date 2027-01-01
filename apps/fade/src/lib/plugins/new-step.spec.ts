import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEdits, systemStamp } from "../edits/edits";
import {
  activeEditsAtom,
  selectedLayerAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { givenPresetAtom } from "../presets/preset-atoms";
import { addAskedStepAtom, askedStepAtom, readyStepAtom } from "./new-step";
import { toolLooks } from "./tool-looks";

const open = () => {
  const edits = createEdits(systemStamp);
  return { key: "photo", edits, saved: edits };
};
const shown = Object.entries(toolLooks).flatMap(([id, { shown }]) =>
  shown && id !== "lens" ? [{ id, values: shown }] : [],
);

describe("a step that was asked for on another page", () => {
  it("waits for the edits of the photo, and comes once", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...shown),
        fc.stringMatching(/^[A-Z][a-z]{2,9}$/),
        ({ id, values }, name) => {
          const registry = makeRegistry();
          registry.set(askedStepAtom, { _tag: "module", id, name, values });
          registry.set(addAskedStepAtom, undefined);
          expect(registry.get(readyStepAtom)).toBeNull();

          registry.set(activeEditsAtom, open());
          for (const _ of ["once", "again"])
            registry.set(addAskedStepAtom, undefined);
          const [, ...added] = registry.get(stackAtom);
          expect(added).toHaveLength(1);
          const chosen = registry.get(selectedLayerAtom);
          expect(added[0]).toBe(chosen);
          expect(chosen).toMatchObject({ name, modules: { [id]: values } });
        },
      ),
    );
  });

  it("is the preset of the photo for a preset", () => {
    const registry = makeRegistry();
    registry.set(activeEditsAtom, open());
    const preset = { id: "warm", name: "Warm", modules: {} };
    registry.set(askedStepAtom, { _tag: "preset", preset });
    registry.set(addAskedStepAtom, undefined);
    expect(registry.get(givenPresetAtom)?.id).toBe("warm");
  });
});
