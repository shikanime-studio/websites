import type { Graph } from "./graph";
import type { DrawnLayer } from "./layers";
import type { Overlay } from "./overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import { builtinPlugins } from "../plugins";
import { overlaysOf } from "./graph";
import { layersOf } from "./layers";

const value = fc.constantFrom(0, 0.5);
const spot = { x: 0, y: 0, fromX: 0, fromY: 0, size: 0.1, clone: true };
const overlay: fc.Arbitrary<Overlay> = fc.record(
  {
    modules: fc.record(
      {
        crop: fc.record({ left: value }),
        light: fc.record({ exposure: value }),
        pixelSort: fc.record({ length: value }),
      },
      { requiredKeys: [] },
    ),
    opacity: fc.constantFrom(0, 0.5, 1),
    mask: fc.constantFrom(
      { kind: "all" as const },
      // It stands for one that covers a fourth.
      ...[{ kind: "brush" as const, strokes: [], inverted: false }],
    ),
    spots: fc.constantFrom([], [spot]),
    reshape: fc.constantFrom(
      [],
      [{ kind: "push" as const, size: 0.1, strength: 1, points: [0, 0] }],
    ),
  },
  { requiredKeys: ["modules", "opacity", "mask"] },
);

const movesIn = (graph: Graph) =>
  overlaysOf(graph).flatMap(({ reshape = [] }) => reshape).length;
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const strengthOf = ({ modules }: Overlay) =>
  (modules.light?.exposure ?? 0) + (modules.pixelSort?.length ?? 0);
const changed = (color: number, step: Overlay) =>
  color * (1 + strengthOf(step));
const coverOf = ({ mask }: Overlay) => (mask.kind === "all" ? 1 : 0.25);

/** What some steps make of a color, with what the shaders do in short. */
const drawOver = (from: number, graph: Graph): number =>
  graph.reduce((color, step) => {
    if (!("branches" in step)) {
      return mix(color, changed(color, step), coverOf(step) * step.opacity);
    }
    const all = step.branches.map((branch) => drawOver(color, branch));
    const mean = all.reduce((sum, one) => sum + one, 0) / all.length;
    return mix(color, mean, step.opacity);
  }, from);

/** One pixel of the photo, healed and bent before the steps. */
function pixelOf(graph: Graph): number {
  const spots = overlaysOf(graph).flatMap(({ spots = [] }) => spots).length;
  return drawOver(1 + spots * 0.1 + movesIn(graph) * 0.01, graph);
}

/** A layer on those below it, as any program lays it. */
function lay(graph: Graph, below: number, layer: DrawnLayer): number {
  const steps = graph.slice(0, layer.upTo);
  const step = steps.at(-1);
  if (layer.kind === "whole") return pixelOf(steps);
  if (!step || "branches" in step) throw new Error("It has no mask");
  const picture = changed(pixelOf(steps.slice(0, -1)), step);
  return mix(below, picture, coverOf(step) * layer.opacity);
}

describe("layersOf", () => {
  it("makes up the photo, however the steps are", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const layers = layersOf(graph, builtinPlugins, movesIn);
        const result = layers.reduce(
          (below, layer) => lay(graph, below, layer),
          Number.NaN,
        );
        expect(result).toBeCloseTo(pixelOf(graph), 9);
      }),
    );
  });

  it("starts with the photo, and has at most one for each step, in order", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const places = layersOf(graph, builtinPlugins, movesIn).map(
          ({ upTo }) => upTo,
        );
        expect(places[0]).toBe(0);
        expect(places).toEqual([...new Set(places)].sort((a, b) => a - b));
        expect(places.at(-1)).toBeLessThanOrEqual(graph.length);
      }),
    );
  });
});
