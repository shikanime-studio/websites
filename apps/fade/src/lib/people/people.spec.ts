import type { Graph } from "@shikanime-studio/images";
import { isActive } from "@shikanime-studio/images";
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
import { plugins } from "../plugins/plugins";
import { usesBodies, usesPeople } from "./people";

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

  it("is so when a face or a body is changed, whatever the mask", async () => {
    const amounts = fc.double({ min: -1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(fc.constantFrom(...plugins), amounts, (plugin, amount) => {
        const [param] = Object.keys(plugin.params);
        const modules = { [plugin.id]: { [param!]: amount } };
        const isChanged = isActive(plugin, modules);
        const graph: Graph = [{ modules, mask: { kind: "all" }, opacity: 1 }];
        const isShape = plugin.kind === "shape";
        expect(usesPeople(graph)).toBe(isShape && isChanged);
        // Their model is not downloaded for anything else.
        const isOfBodies = isShape && plugin.of === "bodies";
        expect(usesBodies(graph)).toBe(isOfBodies && isChanged);
      }),
    );
  });
});
