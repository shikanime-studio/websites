import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "../edits/edit-graph";
import { anyGraph } from "../edits/graph-fixture";
import { namedSteps } from "./layered-file";

describe("namedSteps", () => {
  it("names each step that is drawn", async () => {
    await fc.assert(
      fc.property(anyGraph, (graph) => {
        const { names } = namedSteps(graph);
        expect(names).toHaveLength(drawnGraph(graph).length);
        const all = graph.map(({ name }) => name);
        expect(all).toEqual(expect.arrayContaining([...names]));
      }),
    );
  });
});
