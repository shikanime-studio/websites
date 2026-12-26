import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isCroppingAtom, isRetouchingAtom } from "./edits-atoms";
import { toolAtom, Tools } from "./tool-atoms";

const tool = fc.option(fc.constantFrom(...Tools));

describe("toolAtom", () => {
  it("holds one tool, and crops or heals only while that is the one", async () => {
    await fc.assert(
      fc.property(fc.array(tool, { minLength: 1 }), (taken) => {
        const registry = makeRegistry();
        for (const one of taken) registry.set(toolAtom, one);
        const last = taken.at(-1)!;
        expect(registry.get(toolAtom)).toBe(last);
        expect(registry.get(isCroppingAtom)).toBe(last === "Crop");
        expect(registry.get(isRetouchingAtom)).toBe(last === "Heal");
      }),
    );
  });

  it("is put away by whatever ends the crop", async () => {
    await fc.assert(
      fc.property(fc.array(tool), (before) => {
        const registry = makeRegistry();
        for (const one of [...before, "Crop" as const]) {
          registry.set(toolAtom, one);
        }
        registry.set(isCroppingAtom, false);
        expect(registry.get(toolAtom)).toBeNull();
      }),
    );
  });
});
