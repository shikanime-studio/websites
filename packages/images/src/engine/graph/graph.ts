import type { Overlay } from "./overlay";
import { Schema } from "effect";
import { OverlaySchema } from "./overlay";

/**
 * Overlays that follow each other, and may split in branches that start from
 * the same picture and are blended again. A branch is a graph too. Since a
 * split holds all of its branches, there is no link that could be missing or go
 * in circles, and a plain list of overlays is a graph.
 */

/** How the branches of a split become one picture. Their order is no matter. */
export const BlendModeSchema = Schema.Literals([
  /** What each of them changes, added up. */
  "add",
  /** As much of each. */
  "mix",
  /** The lightest, or the darkest, of each color. */
  "lighten",
  "darken",
]);
export type BlendMode = typeof BlendModeSchema.Type;
export const BlendModes = BlendModeSchema.literals;

export interface Split {
  /** An empty branch is the picture as it was before the split. */
  readonly branches: readonly Graph[];
  readonly blend: BlendMode;
  /** How much of the blend shows, over the picture before the split. */
  readonly opacity: number;
}
export type Graph = ReadonlyArray<Overlay | Split>;

export const GraphSchema: Schema.Codec<Graph> = Schema.Array(
  Schema.Union([
    OverlaySchema,
    Schema.Struct({
      branches: Schema.Array(
        Schema.suspend((): Schema.Codec<Graph> => GraphSchema),
      ),
      blend: BlendModeSchema,
      opacity: Schema.Finite,
    }),
  ]),
);

/**
 * Every overlay, in the order they are drawn: a branch comes whole before the
 * next. The place in this list is what an overlay is known by.
 */
export const overlaysOf = (graph: Graph): readonly Overlay[] =>
  graph.flatMap((step) =>
    "branches" in step ? step.branches.flatMap(overlaysOf) : [step],
  );

/** Without what it changes. Its frame and its spots are of the whole photo. */
const silenced = (graph: Graph): Graph =>
  overlaysOf(graph).map((overlay) => ({ ...overlay, opacity: 0 }));

/**
 * What an overlay is given to change, as a graph: all that is drawn before it.
 * Every overlay keeps its place in `overlaysOf`.
 */
export function inputOf(graph: Graph, place: number): Graph {
  let left = place;
  return graph.flatMap((step): Graph => {
    const first = left;
    const count = overlaysOf([step]).length;
    left -= count;
    if (first < 0) return silenced([step]);
    if (first >= count) return [step];
    if (!("branches" in step)) return silenced([step]);
    // Its branch goes on from the picture before the split.
    let before = first;
    return step.branches.flatMap((branch) => {
      const at = before;
      const size = overlaysOf(branch).length;
      before -= size;
      return at >= 0 && at < size ? inputOf(branch, at) : silenced(branch);
    });
  });
}
