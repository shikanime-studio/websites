import type { Graph, RenderPlugin } from "@shikanime-studio/images";
import {
  madeControlOf,
  overlaysOf,
  paramValues,
  pictureControlOf,
} from "@shikanime-studio/images";
import { Digest } from "@shikanime-studio/std";
import { Effect, Schema } from "effect";
import { Hex } from "effect/encoding";

/** Pictures that edits draw with, such as a backdrop. Edits only name them. */

/** What edits draw with is not on this device. */
export class PictureMissing extends Schema.TaggedError<PictureMissing>()(
  "PictureMissing",
  { id: Schema.String },
) {}

/** Bytes of the name: enough that no two pictures ever share one. */
const IdBytes = 16;

/** The same for the same picture, on every device. */
export const pictureIdOf = (picture: Blob): Effect.Effect<string> =>
  Effect.promise(() => picture.arrayBuffer()).pipe(
    Effect.flatMap(Digest.sha256),
    Effect.map((hash) => Hex.encode(hash.subarray(0, IdBytes))),
  );

/** The pictures that show when these plugins draw a graph, each once. */
export function picturesIn(
  graph: Graph,
  plugins: readonly RenderPlugin[],
): readonly string[] {
  const drawing = plugins.flatMap((plugin) => {
    const control = pictureControlOf(plugin) ?? madeControlOf(plugin);
    return control ? [{ plugin, amount: control.amount }] : [];
  });
  const shown = overlaysOf(graph).flatMap(({ modules, picture }) =>
    picture !== undefined &&
    drawing.some(
      ({ plugin, amount }) => paramValues(plugin, modules)[amount]! > 0,
    )
      ? [picture]
      : [],
  );
  return [...new Set(shown)];
}
