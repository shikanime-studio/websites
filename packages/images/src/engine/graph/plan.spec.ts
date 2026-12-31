import type { Graph } from "./graph";
import type { Overlay } from "./overlay";
import type { Step } from "./plan";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import { builtinPlugins } from "../plugins";
import { overlaysOf } from "./graph";
import { fitSize, planSteps } from "./plan";

const value = fc.constantFrom(0, 0.5);
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.record(
    {
      crop: fc.record({ left: value }),
      light: fc.record({ exposure: value }),
      color: fc.record({ saturation: value }),
      pixelSort: fc.record({ length: value }),
      fromAnotherBuild: fc.record({ strength: value }),
    },
    { requiredKeys: [] },
  ),
  opacity: value,
  mask: fc.constant({ kind: "all" }),
});

const uses = ({ modules }: Overlay, id: string) =>
  Object.values(modules[id] ?? {}).some((v) => v !== 0);
const isDrawn = (o: Overlay) =>
  o.opacity > 0 && ["light", "color", "pixelSort"].some((id) => uses(o, id));

/** Every list of steps: that of the graph, and those of all branches. */
const listsOf = (steps: readonly Step[]): Array<readonly Step[]> => [
  steps,
  ...steps.flatMap((step) =>
    step.kind === "split" ? step.branches.flatMap(listsOf) : [],
  ),
];

/** The places of what is drawn, in the order it is. */
const placesOf = (steps: readonly Step[]): number[] =>
  steps.flatMap((step) => {
    if (step.kind === "passes") return [step.index];
    if (step.kind === "split") return step.branches.flatMap(placesOf);
    const { from, to } = step;
    return Array.from({ length: to - from }, (_, i) => from + i);
  });

/** The overlays that are in a split without opacity, at any depth. */
const lostOf = (graph: Graph): readonly Overlay[] =>
  graph.flatMap((step) => {
    if (!("branches" in step)) return [];
    return step.opacity === 0
      ? overlaysOf([step])
      : step.branches.flatMap(lostOf);
  });

describe("planSteps", () => {
  it("draws every overlay that changes something once, bottom first", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const lost = new Set(lostOf(graph));
        const expected = overlaysOf(graph).flatMap((o, i) =>
          isDrawn(o) && !lost.has(o) ? [i] : [],
        );
        expect(placesOf(planSteps(graph, builtinPlugins))).toEqual(expected);
      }),
    );
  });

  it("draws neighbours together, except one that needs the whole image", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const overlays = overlaysOf(graph);
        for (const steps of listsOf(planSteps(graph, builtinPlugins))) {
          steps.forEach((step, i) => {
            if (step.kind === "split") return;
            if (step.kind === "passes") {
              expect(uses(overlays[step.index]!, "pixelSort")).toBe(true);
              expect(step.plugins.map(({ id }) => id)).toEqual(["pixelSort"]);
              return;
            }
            const range = overlays.slice(step.from, step.to);
            expect(range.some((o) => uses(o, "pixelSort"))).toBe(false);
            const next = steps[i + 1];
            if (next?.kind === "color") {
              expect(next.from).toBeGreaterThan(step.to);
            }
          });
        }
      }),
    );
  });

  it("keeps the branches that change nothing, which a blend counts", async () => {
    const still: Overlay = { modules: {}, mask: { kind: "all" }, opacity: 1 };
    const lit = { ...still, modules: { light: { exposure: 0.5 } } };
    const split = { branches: [[still], [lit], []], blend: "mix", opacity: 1 };
    expect(planSteps([split] as Graph, builtinPlugins)).toEqual([
      {
        ...{ kind: "split", blend: "mix", opacity: 1 },
        branches: [[], [{ kind: "color", from: 1, to: 2 }], []],
      },
    ]);
    const idle = { ...split, branches: [[still], []] };
    expect(planSteps([idle] as Graph, builtinPlugins)).toEqual([]);
  });
});

describe("fitSize", () => {
  const side = fc.integer({ min: 1, max: 20000 });

  it("fits, is never larger than the photo, and keeps its shape", async () => {
    await fc.assert(
      fc.property(side, side, side, (width, height, longEdge) => {
        const fitted = fitSize(width, height, longEdge);
        const long = Math.max(fitted.width, fitted.height);
        expect(long).toBe(Math.min(longEdge, Math.max(width, height)));
        const scale = long / Math.max(width, height);
        // To the nearest pixel, and at least one.
        for (const [now, before] of [
          [fitted.width, width],
          [fitted.height, height],
        ] as const) {
          expect(Number.isInteger(now)).toBe(true);
          expect(
            Math.abs(now - Math.max(1, before * scale)),
          ).toBeLessThanOrEqual(0.5 + 1e-9);
        }
      }),
    );
  });
});
