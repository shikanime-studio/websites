import type { PasteOptions } from "./copied";
import type { Graph, Layer, Split } from "./edit-graph";
import type { Stamp } from "./edits";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pasteInto, rangeOf } from "./copied";
import { drawnGraph, placesIn } from "./edit-graph";
import { createEdits, globalLayer, history } from "./edits";

function stamps(): Stamp {
  let count = 0;
  return { id: () => `new-${count++}`, now: () => count };
}

const amount = fc.constantFrom(-0.5, 0.25, 1);
const modules = fc.record(
  {
    light: fc.record({ exposure: amount }),
    lens: fc.record({ distortion: amount }),
    crop: fc.record({ left: fc.constantFrom(0.1, 0.2) }),
  },
  { requiredKeys: [] },
);
const spot = {
  ...{ x: 0.2, y: 0.3, fromX: 0.6, fromY: 0.7 },
  ...{ size: 0.02, clone: false },
};
const looks = {
  modules,
  visible: fc.boolean(),
  opacity: fc.constantFrom(0.5, 1),
};
const global = fc.record({
  ...{ id: fc.constant(globalLayer.id), name: fc.constant(globalLayer.name) },
  ...looks,
  mask: fc.constant({ kind: "all" } as const),
}).chain((layer) =>
  fc.constantFrom<Layer>(layer, { ...layer, spots: [spot] }),
);
const overlay: fc.Arbitrary<Layer> = fc.record({
  ...{ id: fc.uuid(), name: fc.constantFrom("Linear 1", "Radial 1") },
  ...looks,
  modules: fc.record({ light: fc.record({ exposure: amount }) }),
  mask: fc.constant({
    ...{ kind: "linear", angle: 0, position: 0.5 },
    ...{ softness: 0.5, inverted: false },
  } as const),
});
const split: fc.Arbitrary<Split> = fc.record({
  ...{ id: fc.uuid(), name: fc.constant("Split 1"), visible: fc.boolean() },
  ...{ opacity: fc.constantFrom(0.5, 1), blend: fc.constantFrom("add", "mix") },
  branches: fc.array(
    fc.record({ id: fc.uuid(), steps: fc.array(overlay, { maxLength: 2 }) }),
    { minLength: 2, maxLength: 3 },
  ),
});
const above = fc.array(fc.oneof(overlay, split), { maxLength: 3 });
const stack = fc
  .tuple(global, above)
  .map(([bottom, others]): [Layer, ...Graph] => [bottom, ...others]);
const options: fc.Arbitrary<PasteOptions> = fc.record({
  ...{ overlays: fc.boolean(), crop: fc.boolean(), healing: fc.boolean() },
});

const edited = (draft: Graph, stamp = stamps()) => ({
  ...createEdits(stamp),
  draft,
});

describe("pasteInto", () => {
  it("takes what was asked for, and leaves the rest", async () => {
    await fc.assert(
      fc.property(stack, stack, options, (own, copied, wanted) => {
        const { draft } = pasteInto(edited(own), copied, wanted, stamps());
        const [from, before, after] = [copied[0], own[0], draft[0] as Layer];
        expect(after.id).toBe(globalLayer.id);
        for (const id of ["light", "lens"]) {
          expect(after.modules[id]).toEqual(from.modules[id]);
        }
        const [crop, cropped] = ["crop", wanted.crop ? from : before] as const;
        expect(after.modules[crop]).toEqual(cropped.modules[crop]);
        expect(after.spots).toEqual((wanted.healing ? from : before).spots);
        expect(drawnGraph(draft.slice(1))).toEqual(
          drawnGraph((wanted.overlays ? copied : own).slice(1)),
        );
      }),
    );
  });

  it("makes a photo look like the one it is from, with all options", async () => {
    const all = { overlays: true, crop: true, healing: true };
    await fc.assert(
      fc.property(stack, stack, (own, copied) => {
        const { draft } = pasteInto(edited(own), copied, all, stamps());
        expect(drawnGraph(draft)).toEqual(drawnGraph(copied));
      }),
    );
  });

  it("is one version, with what was there before it, and once is enough", async () => {
    await fc.assert(
      fc.property(stack, stack, options, (own, copied, wanted) => {
        const stamp = stamps();
        const before = edited(own, stamp);
        const once = pasteInto(before, copied, wanted, stamp);
        expect(pasteInto(once, copied, wanted, stamp)).toBe(once);
        if (once === before) return;
        const [pasted, kept] = history(once);
        expect(pasted!.label).toBe("Paste edits");
        expect(kept!.stack).toEqual(own);
      }),
    );
  });

  it("gives overlays names of their own, so no two share one", async () => {
    await fc.assert(
      fc.property(stack, stack, options, (own, copied, wanted) => {
        const { draft } = pasteInto(edited(own), copied, wanted, stamps());
        const places = placesIn(draft);
        expect(new Set(places).size).toBe(places.length);
      }),
    );
  });
});

describe("rangeOf", () => {
  it("has both ends and all between, from either side", async () => {
    const list = Array.from({ length: 9 }, (_, i) => i);
    await fc.assert(
      fc.property(fc.nat(8), fc.nat(8), (from, to) => {
        const range = rangeOf(list, from, to);
        expect(range).toEqual(rangeOf(list, to, from));
        expect(range).toHaveLength(Math.abs(from - to) + 1);
        expect(range).toEqual(expect.arrayContaining([from, to]));
      }),
    );
  });
});
