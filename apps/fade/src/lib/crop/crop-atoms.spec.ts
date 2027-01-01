import type { Turn } from "./crop-atoms";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEdits, systemStamp } from "../edits/edits";
import { activeEditsAtom, editActionAtom } from "../edits/edits-atoms";
import { Aspects } from "./crop";
import { aspectAtom, cropAtom, cropByHandAtom, turnAtom } from "./crop-atoms";

const turn = fc.constantFrom<Turn[]>(
  ...(["left", "right", "horizontally", "vertically"] as const),
);

describe("turnAtom", () => {
  it("turns the photo whichever overlay is selected, and its shape with it", async () => {
    await fc.assert(
      fc.property(
        fc.array(turn),
        fc.constantFrom(...Aspects),
        fc.boolean(),
        (turns, aspect, hasMask) => {
          const registry = makeRegistry();
          const edits = createEdits(systemStamp);
          registry.set(activeEditsAtom, { key: "photo", edits, saved: edits });
          registry.set(aspectAtom, aspect);
          if (hasMask) {
            registry.set(editActionAtom, { _tag: "addLayer", kind: "radial" });
          }
          for (const one of turns) registry.set(turnAtom, one);

          const sideways = turns.filter((t) => t === "left" || t === "right");
          const isSideways = sideways.length % 2 === 1;
          const crop = registry.get(cropAtom);
          expect(crop.turns % 2).toBe(isSideways ? 1 : 0);
          expect(crop.mirrored).toBe((turns.length - sideways.length) % 2);
          const { 0: a, 1: b } = aspect.split(":");
          expect(registry.get(aspectAtom)).toBe(
            isSideways && b ? `${b}:${a}` : aspect,
          );
        },
      ),
    );
  });
});

describe("cropByHandAtom", () => {
  it("leaves the shape as it was, and cuts as it is told", async () => {
    const cut = fc.double({ min: 0, max: 0.4, noNaN: true });
    await fc.assert(
      fc.property(cut, fc.constantFrom(...Aspects), (left, aspect) => {
        const registry = makeRegistry();
        const edits = createEdits(systemStamp);
        registry.set(activeEditsAtom, { key: "photo", edits, saved: edits });
        registry.set(aspectAtom, aspect);
        registry.set(cropByHandAtom, { left });
        expect(registry.get(cropAtom).left).toBe(left);
        expect(registry.get(aspectAtom)).toBe(aspect);
      }),
    );
  });
});
