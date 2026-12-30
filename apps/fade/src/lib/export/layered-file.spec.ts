import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "../edits/edit-graph";
import { anyGraph } from "../edits/graph-fixture";
import { LayeredSchema, namedSteps } from "./layered-file";

describe("namedSteps", () => {
  it("keeps the steps and the photo, and names each that is drawn", async () => {
    await fc.assert(
      fc.property(fc.string(), anyGraph, (photo, graph) => {
        const { names, steps } = namedSteps(photo, graph);
        expect(names).toHaveLength(drawnGraph(graph).length);
        const read = Schema.decodeSync(LayeredSchema)(steps);
        expect(read.photo).toBe(photo);
        expect(read.edits.draft).toEqual(graph);
        expect(read.edits.forks).toHaveLength(1);
      }),
    );
  });
});
