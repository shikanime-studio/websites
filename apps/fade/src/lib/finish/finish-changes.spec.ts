import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEdits, shownVersion } from "../edits/edits";
import { presetStepOf } from "../edits/preset-step";
import { builtinPresets } from "../presets/presets";
import { asOne, FinishLabel, giving, inTurn } from "./finish-changes";

let ids = 0;
const stamp = { id: () => `step-${ids++}`, now: () => 0 };
const presets = fc.constantFrom(...builtinPresets);

describe("what is done to the edits of a photo", () => {
  it("gives the last of some presets, as a photo has one", async () => {
    await fc.assert(
      fc.property(fc.array(presets, { minLength: 1 }), (given) => {
        const change = inTurn(given.map((one) => giving(one, stamp)));
        const { draft } = change(createEdits(stamp));
        expect(presetStepOf(draft)?.preset).toBe(given.at(-1)!.id);
        expect(presetStepOf(draft)?.modules).toEqual(given.at(-1)!.modules);
      }),
    );
  });

  it("is one version, however many changes there are", async () => {
    await fc.assert(
      fc.property(fc.array(presets, { minLength: 1 }), (given) => {
        const before = createEdits(stamp);
        const all = inTurn(given.map((one) => giving(one, stamp)));
        const after = asOne(all, stamp)(before);
        expect(after.versions.length).toBe(before.versions.length + 1);
        expect(shownVersion(after).label).toBe(FinishLabel);
        expect(after.draft.length).toBe(all(before).draft.length);
      }),
    );
  });

  it("is nothing where there is nothing to do", () => {
    const edits = createEdits(stamp);
    expect(asOne(inTurn([]), stamp)(edits)).toBe(edits);
  });
});
