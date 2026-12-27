import type { Graph } from "./graph/graph";
import type { Overlay } from "./graph/overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { choosePlugins } from "./chosen-plugins";
import { overlaysOf } from "./graph/graph";
import { anyGraph } from "./graph/graph-fixture";
import { planSteps } from "./graph/plan";
import { framingOf } from "./passes/framing";
import { builtinPlugins } from "./plugins";

const ids = builtinPlugins.map(({ id }) => id);

/** Overlays that set any of the plugins, also one that is not there. */
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc
    .array(fc.constantFrom(...builtinPlugins), { maxLength: 4 })
    .map((used) => ({
      ...Object.fromEntries(
        used.map(({ id, params }) => [
          id,
          Object.fromEntries(
            Object.entries(params).map(([name, { max }]) => [name, max]),
          ),
        ]),
      ),
      unheardOf: { amount: 1 },
    })),
  mask: fc.constant({ kind: "all" as const }),
  opacity: fc.constantFrom(0, 1),
});
const cases = fc.tuple(anyGraph(overlay), fc.subarray(ids));

describe("choosePlugins", () => {
  it("draws what is left when the others were never there", async () => {
    await fc.assert(
      fc.property(cases, ([asked, on]) => {
        const { graph, plugins } = choosePlugins(asked, builtinPlugins, on);
        expect(plugins.map(({ id }) => id)).toEqual(
          ids.filter((id) => on.includes(id)),
        );
        for (const { modules } of overlaysOf(graph)) {
          if (plugins.length === ids.length) continue;
          expect(on).toEqual(expect.arrayContaining(Object.keys(modules)));
        }
        const photo = { width: 60, height: 40 };
        expect(framingOf(graph, plugins, photo)).toEqual(
          framingOf(asked, plugins, photo),
        );
        expect(planSteps(graph, plugins)).toEqual(planSteps(asked, plugins));
      }),
    );
  });

  it("keeps every overlay in its place, with all else that it has", async () => {
    const without = (graph: Graph) =>
      overlaysOf(graph).map(({ modules: _, ...rest }) => rest);
    await fc.assert(
      fc.property(cases, ([asked, on]) => {
        const { graph } = choosePlugins(asked, builtinPlugins, on);
        expect(without(graph)).toEqual(without(asked));
      }),
    );
  });

  it("changes nothing when all are chosen, or none is named", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const all = { graph, plugins: builtinPlugins };
        expect(choosePlugins(graph, builtinPlugins, undefined)).toEqual(all);
        expect(choosePlugins(graph, builtinPlugins, ids)).toEqual(all);
      }),
    );
  });
});
