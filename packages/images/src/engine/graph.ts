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
