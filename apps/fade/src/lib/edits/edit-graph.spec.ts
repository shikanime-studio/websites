import type { Graph, Layer } from "./edit-graph";
import { everyColor, overlaysOf } from "@shikanime-studio/images";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import {
  drawnGraph,
  filterSteps,
  GraphSchema,
  graphUpTo,
  insertAfter,
  isMasked,
  isSplit,
  layersIn,
  mapSteps,
  nodeOf,
  placesIn,
  stepsIn,
  withNewIds,
} from "./edit-graph";

const added: Layer = {
  ...{ id: "new", name: "New", visible: true, opacity: 1 },
  ...{ mask: { kind: "all" }, modules: {} },
};

describe("graphSchema", () => {
  it("can be stored and read back", async () => {
    const json = Schema.fromJsonString(GraphSchema);
    await fc.assert(
      fc.property(anyGraph, (steps) => {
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
      fc.property(anyGraph, fc.nat(), (steps, index) => {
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
      fc.property(anyGraph, (steps) => {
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
      fc.property(anyGraph, (steps) => {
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

describe("nodeOf", () => {
  it("finds every step, and the branches with nothing in them", async () => {
    await fc.assert(
      fc.property(anyGraph, (steps) => {
        const splits = stepsIn(steps).filter(isSplit);
        const empty = splits
          .flatMap(({ branches }) => branches)
          .filter((branch) => branch.steps.length === 0);
        const nodes = [...stepsIn(steps), ...empty];
        for (const node of nodes) expect(nodeOf(steps, node.id)).toBe(node);
        const found = placesIn(steps).filter((id) => nodeOf(steps, id));
        expect(found).toHaveLength(nodes.length);
      }),
    );
  });
});

describe("graphUpTo", () => {
  it("has what is before a node, and the node last", async () => {
    await fc.assert(
      fc.property(anyGraph, (steps) => {
        const seen = (graph: Graph, before: Graph) => {
          for (const [index, step] of graph.entries()) {
            const earlier = [...before, ...graph.slice(0, index)];
            expect(graphUpTo(steps, step.id)).toEqual([...earlier, step]);
            if (!isSplit(step)) continue;
            for (const branch of step.branches) {
              expect(graphUpTo(steps, branch.id)).toEqual(earlier);
              seen(branch.steps, earlier);
            }
          }
        };
        seen(steps, []);
        expect(graphUpTo(steps, "gone")).toBeUndefined();
      }),
    );
  });
});

describe("isMasked", () => {
  it("is of a mask that is not all, or of some colors", async () => {
    const mask = fc.constantFrom<Layer["mask"]>(
      { kind: "all" },
      { kind: "brush", strokes: [], inverted: false },
    );
    await fc.assert(
      fc.property(mask, fc.boolean(), (shape, hasRange) => {
        const range = hasRange ? { range: everyColor } : {};
        const layer = { ...added, mask: shape, ...range };
        expect(isMasked(layer)).toBe(hasRange || shape.kind !== "all");
      }),
    );
  });
});
