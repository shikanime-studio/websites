import type { Graph } from "./places";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { graphs, stepsIn } from "../testings/graphs";
import {
  moveStep,
  placeBefore,
  placeBeside,
  placesIn,
  placesOf,
} from "./places";

const stepOfGraph = graphs.chain((graph) =>
  fc.record({
    graph: fc.constant(graph),
    id: fc.constantFrom(...stepsIn(graph).map((step) => step.id)),
  }),
);
const idsOf = (graph: Graph) => stepsIn(graph).map(({ id }) => id);

describe("moveStep", () => {
  it("puts a step where it is told, and loses none", async () => {
    await fc.assert(
      fc.property(stepOfGraph, fc.nat(), ({ graph, id }, pick) => {
        const own = placesOf(graph, id);
        const places = placesIn(graph).filter((place) => !own.includes(place));
        fc.pre(places.length > 0);
        const after = places[pick % places.length]!;
        const moved = moveStep(graph, id, after);
        expect(placeBefore(moved, id)).toBe(after);
        expect(idsOf(moved).toSorted()).toEqual(idsOf(graph).toSorted());
        expect(placesOf(moved, id)).toEqual(own);
      }),
    );
  });
});

describe("placeBeside", () => {
  it("goes one place at a time, and back again", async () => {
    const ways = fc.constantFrom(-1 as const, 1 as const);
    await fc.assert(
      fc.property(stepOfGraph, ways, ({ graph, id }, by) => {
        const after = placeBeside(graph, id, by);
        if (after === undefined) return;
        const moved = moveStep(graph, id, after);
        expect(moved).not.toEqual(graph);
        const back = placeBeside(moved, id, by === 1 ? -1 : 1)!;
        expect(moveStep(moved, id, back)).toEqual(graph);
      }),
    );
  });
});
