import type { ReshapeStroke } from "@shikanime-studio/images";
import type { PasteOptions } from "./copied";
import type { Graph, Layer, Split } from "./edit-graph";
import type { Stamp } from "./edits";
import type { PhotoPart } from "./photo-parts";
import { aiFill } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pasteInto } from "./copied";
import {
  drawnGraph,
  isMasked,
  isSplit,
  layersIn,
  placesIn,
} from "./edit-graph";
import { createEdits, globalLayer, history, isFilled } from "./edits";
import { partIn, withoutPart } from "./photo-parts";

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
const stroke: ReshapeStroke = {
  ...{ kind: "grow", size: 0.1, strength: 1 },
  points: [0.2, 0.3],
};
const looks = {
  modules,
  visible: fc.boolean(),
  opacity: fc.constantFrom(0.5, 1),
};
const global = fc
  .record({
    ...{ id: fc.constant(globalLayer.id), name: fc.constant(globalLayer.name) },
    ...looks,
    mask: fc.constant({ kind: "all" } as const),
  })
  .chain((layer) =>
    fc.constantFrom<Layer>(
      layer,
      { ...layer, spots: [spot] },
      { ...layer, reshape: [stroke] },
      { ...layer, spots: [spot], reshape: [stroke] },
    ),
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
/** A part that a model filled, with or without other edits on it. */
const filled: fc.Arbitrary<Layer> = fc
  .record({
    ...{ id: fc.uuid(), isEdited: fc.boolean(), exposure: amount },
    picture: fc.stringMatching(/^[0-9a-f]{32}$/),
  })
  .map(({ id, isEdited, exposure, picture }) => ({
    ...{ id, name: "Fill 1", visible: true, opacity: 1, picture },
    mask: { kind: "brush", inverted: false, strokes: [] },
    modules: {
      [aiFill.id]: { amount: 1, width: 0.5 },
      ...(isEdited && { light: { exposure } }),
    },
  }));
const filledStack = fc
  .tuple(stack, fc.array(filled, { maxLength: 2 }))
  .map(([steps, fills]): [Layer, ...Graph] => [...steps, ...fills]);
const options: fc.Arbitrary<PasteOptions> = fc.record({
  ...{ overlays: fc.boolean(), crop: fc.boolean(), healing: fc.boolean() },
  reshaping: fc.boolean(),
});

const ownParts = ["crop", "heal", "reshape"] as const;
const withoutParts = (graph: Graph) =>
  ownParts.reduce((left, part) => withoutPart(left, part), graph);

const edited = (draft: Graph, stamp = stamps()) => ({
  ...createEdits(stamp),
  draft,
});

describe("pasteInto", () => {
  it("takes what was asked for, and leaves the rest", async () => {
    await fc.assert(
      fc.property(stack, stack, options, (own, copied, wanted) => {
        const { draft } = pasteInto(edited(own), copied, wanted, stamps());
        const after = draft[0] as Layer;
        expect(after.id).toBe(globalLayer.id);
        const { light } = after.modules;
        expect(copied[0].modules).toEqual(
          light
            ? expect.objectContaining({ light })
            : expect.not.objectContaining({ light: expect.anything() }),
        );
        const partOf = (part: PhotoPart, isWanted: boolean) =>
          expect(partIn(draft, part)).toEqual(
            partIn(isWanted ? copied : own, part),
          );
        partOf("lens", true);
        partOf("crop", wanted.crop);
        partOf("heal", wanted.healing);
        partOf("reshape", wanted.reshaping);
        const masked = (graph: Graph) =>
          drawnGraph(
            withoutParts(graph).filter(
              (step) => isSplit(step) || isMasked(step),
            ),
          );
        expect(masked(draft)).toEqual(masked(wanted.overlays ? copied : own));
      }),
    );
  });

  it("makes a photo look like the one it is from, with all options", async () => {
    const all = {
      ...{ overlays: true, crop: true },
      ...{ healing: true, reshaping: true },
    };
    await fc.assert(
      fc.property(stack, stack, (own, copied) => {
        const { draft } = pasteInto(edited(own), copied, all, stamps());
        for (const part of ownParts) {
          expect(partIn(draft, part)).toEqual(partIn(copied, part));
        }
        const rest = (graph: Graph) => drawnGraph(withoutParts(graph));
        expect(rest(draft)).toEqual(rest(copied));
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

  it("leaves what fills a part on its own photo", async () => {
    const all = {
      ...{ overlays: true, crop: true },
      ...{ healing: true, reshaping: true },
    };
    const fillsOf = (graph: Graph) =>
      layersIn(graph)
        .filter(isFilled)
        .map(({ picture }) => picture);
    await fc.assert(
      fc.property(filledStack, filledStack, (own, copied) => {
        const { draft } = pasteInto(edited(own), copied, all, stamps());
        expect(fillsOf(draft)).toEqual(fillsOf(own));
        // What else such a step does is taken along.
        const edits = (graph: Graph) =>
          layersIn(graph).filter(({ name, modules }) =>
            name.startsWith("Fill") ? "light" in modules : false,
          ).length;
        expect(edits(draft)).toBeGreaterThanOrEqual(edits(copied));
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
