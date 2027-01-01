import type { ReshapeStroke } from "@shikanime-studio/images";
import type { Graph, Layer } from "./edit-graph";
import type { PhotoPart } from "./photo-parts";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import { isSplit, layersIn, mapSteps } from "./edit-graph";
import { createEdits, globalLayer, GlobalLayerId, systemStamp } from "./edits";
import {
  changesNothing,
  holderOf,
  isPhotoPart,
  partIn,
  setPart,
  stepOfPart,
  withoutPart,
} from "./photo-parts";

const crop = fc.constantFrom({ turns: 1 }, { left: 0.1 });
const lens = fc.constantFrom({ distortion: 0.5 }, { distortion: -0.5 });
const spot = {
  ...{ x: 0.2, y: 0.3, fromX: 0.6, fromY: 0.7 },
  ...{ size: 0.02, clone: false },
};
const stroke: ReshapeStroke = {
  ...{ kind: "grow", size: 0.1, strength: 1 },
  points: [0.2, 0.3],
};

type Edits = ReturnType<typeof createEdits>;
/** Any part, with how to set it to a value or to nothing. */
const change = fc.oneof(
  crop.map((value) => ({ part: "crop", value }) as const),
  lens.map((value) => ({ part: "lens", value }) as const),
  fc.constant({ part: "heal", value: [spot] } as const),
  fc.constant({ part: "reshape", value: [stroke] } as const),
);
type Change = typeof change extends fc.Arbitrary<infer A> ? A : never;

function set(edits: Edits, now: Change): Edits {
  switch (now.part) {
    case "crop":
    case "lens":
      return setPart(edits, now.part, now.value, systemStamp);
    case "heal":
      return setPart(edits, now.part, now.value, systemStamp);
    default:
      return setPart(edits, now.part, now.value, systemStamp);
  }
}

/** Edits of today, or of an earlier Fade with all parts in one overlay. */
const edits = fc
  .record({ others: anyGraph, isOld: fc.boolean() })
  .map(({ others, isOld }): Edits => {
    const old: Layer = {
      ...globalLayer,
      modules: { light: { exposure: 1 }, crop: { turns: 2 }, lens: {} },
      ...{ spots: [spot], reshape: [stroke] },
    };
    const named = others.map((step, index) => ({ ...step, name: `${index}` }));
    const draft: Graph = [isOld ? old : globalLayer, ...named];
    return { ...createEdits(systemStamp), draft };
  });

const holders = (graph: Graph, part: PhotoPart) =>
  layersIn(graph).filter((layer) => partIn([layer], part) !== undefined);

describe("setPart", () => {
  it("has each part once, in a step with nothing else", async () => {
    await fc.assert(
      fc.property(
        edits,
        fc.array(change, { minLength: 1, maxLength: 8 }),
        (before, changes) => {
          const after = changes.reduce(set, before);
          for (const part of new Set(changes.map((one) => one.part))) {
            const value = changes.filter((one) => one.part === part).at(-1);
            expect(partIn(after.draft, part)).toEqual(value?.value);
            const found = holders(after.draft, part);
            expect(found).toHaveLength(1);
            expect(found[0]).toBe(holderOf(after.draft, part));
            expect(found[0]!.id).not.toBe(GlobalLayerId);
            expect(isPhotoPart(found[0]!)).toBe(true);
          }
          // All else is where it was.
          const [first, ...others] = before.draft;
          expect(after.draft.slice(1, 1 + others.length)).toEqual(others);
          expect(after.draft[0]).toMatchObject({
            modules:
              "light" in (first as Layer).modules
                ? { light: { exposure: 1 } }
                : {},
          });
        },
      ),
    );
  });

  it("takes the step away with what is in it", async () => {
    await fc.assert(
      fc.property(edits, change, (before, one) => {
        const { part } = one;
        const after = setPart(set(before, one), part, undefined, systemStamp);
        expect(after.draft).toEqual(withoutPart(before.draft, part));
        expect(partIn(after.draft, part)).toBeUndefined();
        expect(setPart(after, part, undefined, systemStamp)).toBe(after);
      }),
    );
  });
});

describe("stepOfPart", () => {
  it("is a step with that part alone, or nothing", async () => {
    await fc.assert(
      fc.property(edits, change, ({ draft }, { part }) => {
        const step = stepOfPart(draft, part, systemStamp.id);
        const value = partIn(draft, part);
        expect(step === undefined).toBe(value === undefined);
        if (!step) return;
        expect(partIn([step], part)).toEqual(value);
        expect(isPhotoPart(step)).toBe(true);
        expect(withoutPart([step], part)).toEqual([]);
      }),
    );
  });
});

describe("changesNothing", () => {
  const visibly = (graph: Graph, visible: boolean) =>
    mapSteps(graph, (step) => ({ ...step, visible }));

  it("is so without settings or with all steps hidden only", async () => {
    await fc.assert(
      fc.property(anyGraph, (graph) => {
        const unset = mapSteps(graph, (step) =>
          isSplit(step) ? step : { ...step, modules: {} },
        );
        expect(changesNothing(unset)).toBe(true);
        expect(changesNothing(visibly(graph, false))).toBe(true);
        const hasLayers = layersIn(graph).length > 0;
        expect(changesNothing(visibly(graph, true))).toBe(!hasLayers);
      }),
    );
  });
});
