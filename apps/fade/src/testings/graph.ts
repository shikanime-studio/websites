import type { Graph, Layer, Step } from "../lib/edits/edit-graph";
import { BlendModes } from "@shikanime-studio/images";
import * as fc from "fast-check";

/** Graphs for property tests. */

const known = { id: fc.uuid(), name: fc.string(), visible: fc.boolean() };
const opacity = fc.constantFrom(0.5, 1);
const layer: fc.Arbitrary<Layer> = fc.record({
  ...{ ...known, opacity },
  mask: fc.constant({ kind: "all" as const }),
  modules: fc.record({ light: fc.record({ exposure: fc.constantFrom(1, 2) }) }),
});

/** Any graph with at least one step, with splits in splits. */
export const anyGraph = fc
  .letrec<{ steps: Graph; step: Step }>((tie) => ({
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
  }))
  .steps.filter((steps) => steps.length > 0);
