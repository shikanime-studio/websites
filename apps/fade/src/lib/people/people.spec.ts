import type { Graph } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawnGraph } from "../edits/edit-graph";
import {
  addLayer,
  createEdits,
  maskKindOf,
  NewLayerKinds,
  systemStamp,
} from "../edits/edits";
import { usesPeople } from "./people";

describe("usesPeople", () => {
  it("is so when any overlay is for people, however deep it is", async () => {
    const kinds = fc.array(fc.constantFrom(...NewLayerKinds), { maxLength: 4 });
    await fc.assert(
      fc.property(kinds, fc.nat({ max: 3 }), (list, depth) => {
        const { draft } = list.reduce(
          (edits, kind) => addLayer(edits, kind, systemStamp),
          createEdits(systemStamp),
        );
        let graph: Graph = drawnGraph(draft);
        for (let i = 0; i < depth; i++) {
          const branches = [[], graph];
          graph = [{ branches, blend: "mix", opacity: 1 }];
        }
        expect(usesPeople(graph)).toBe(
          list.some((kind) => maskKindOf(kind) === "people"),
        );
      }),
    );
  });
});
