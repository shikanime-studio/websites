import type { Graph, Layer, Step } from "./edit-graph";
import { BlendModes, overlaysOf } from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  drawnGraph,
  filterSteps,
  GraphSchema,
  insertAfter,
  isSplit,
  layersIn,
  mapSteps,
  placesIn,
  stepsIn,
  withNewIds,
} from "./edit-graph";

const known = { id: fc.uuid(), name: fc.string(), visible: fc.boolean() };
const opacity = fc.constantFrom(0.5, 1);
const layer: fc.Arbitrary<Layer> = fc.record({
  ...{ ...known, opacity },
  mask: fc.constant({ kind: "all" as const }),
  modules: fc.record({ light: fc.record({ exposure: fc.constantFrom(1, 2) }) }),
});

/** Any graph with at least one step, with splits in splits. */
const graph = fc.letrec<{ steps: Graph; step: Step }>((tie) => ({
  steps: fc.array(tie("step"), { maxLength: 4 }),
  step: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    { weight: 3, arbitrary: layer },
    fc.record({
      ...{ ...known, opacity, blend: fc.constantFrom(...BlendModes) },
      branches: fc.array(fc.record({ id: fc.uuid(), steps: tie("steps") }), {
        ...{ minLength: 2, maxLength: 3 },
      }),
    }),
  ),
})).steps.filter((steps) => steps.length > 0);

const added: Layer = {
  ...{ id: "new", name: "New", visible: true, opacity: 1 },
  ...{ mask: { kind: "all" }, modules: {} },
};

describe("graphSchema", () => {
  it("can be stored and read back", async () => {
    const json = Schema.fromJsonString(GraphSchema);
    await fc.assert(
      fc.property(graph, (steps) => {
        const text = Schema.encodeSync(json)(steps);
        expect(Schema.decodeSync(json)(text)).toEqual(steps);
      }),
    );
  });

  it("refuses a split with one branch", () => {
    const split = {
      ...{ id: "s", name: "Split", visible: true, opacity: 1, blend: "add" },
      branches: [{ id: "b", steps: [] }],
    };
    expect(Schema.is(GraphSchema)([split])).toBe(false);
  });
});

describe("insertAfter", () => {
  it("puts a step at any place, and nowhere else", async () => {
    await fc.assert(
      fc.property(graph, fc.nat(), (steps, index) => {
        const places = placesIn(steps);
        const place = places[index % places.length]!;
        const more = insertAfter(steps, [added], place);
        expect(stepsIn(more)).toHaveLength(stepsIn(steps).length + 1);
        expect(filterSteps(more, ({ id }) => id !== "new")).toEqual(steps);
        expect(insertAfter(steps, [added], "gone")).toEqual(steps);
        // Right after a step, or first in a branch.
        const before = new Map<string, string>();
        const visit = (list: Graph, start: string) =>
          list.reduce((previous, step) => {
            before.set(step.id, previous);
            if (isSplit(step)) {
              step.branches.forEach((branch) => visit(branch.steps, branch.id));
            }
            return step.id;
          }, start);
        visit(more, "start");
        expect(before.get("new")).toBe(place);
      }),
    );
  });
});

describe("mapSteps and withNewIds", () => {
  it("reach every step, and change only what they say", async () => {
    await fc.assert(
      fc.property(graph, (steps) => {
        expect(mapSteps(steps, (step) => step)).toEqual(steps);
        let count = 0;
        const copy = withNewIds(steps, () => `copy-${count++}`);
        const places = placesIn(copy);
        expect(new Set(places).size).toBe(placesIn(steps).length);
        expect(places.every((id) => id.startsWith("copy-"))).toBe(true);
        expect(drawnGraph(copy)).toEqual(drawnGraph(steps));
      }),
    );
  });
});

describe("drawnGraph", () => {
  it("has the overlays that are visible, in the same order", async () => {
    await fc.assert(
      fc.property(graph, (steps) => {
        const visible = layersIn(filterSteps(steps, (step) => step.visible));
        expect(overlaysOf(drawnGraph(steps))).toEqual(
          visible.map(({ modules, mask, opacity }) => ({
            ...{ modules, mask, opacity },
          })),
        );
      }),
    );
  });
});
