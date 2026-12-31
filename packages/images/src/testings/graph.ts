import type { Graph } from "../engine/graph/graph";
import type { Overlay } from "../engine/graph/overlay";
import * as fc from "fast-check";
import { BlendModes } from "../engine/graph/graph";

/** Any graph of these overlays, with splits in splits. */
export const anyGraph = (overlay: fc.Arbitrary<Overlay>): fc.Arbitrary<Graph> =>
  fc.letrec<{ graph: Graph; step: Graph[number] }>((tie) => ({
    graph: fc.array(tie("step"), { maxLength: 5 }),
    step: fc.oneof(
      { depthSize: "small", withCrossShrink: true },
      { weight: 4, arbitrary: overlay },
      {
        weight: 1,
        arbitrary: fc.record({
          branches: fc.array(tie("graph"), { minLength: 2, maxLength: 3 }),
          blend: fc.constantFrom(...BlendModes),
          opacity: fc.constantFrom(0, 0.5, 1),
        }),
      },
    ),
  })).graph;
