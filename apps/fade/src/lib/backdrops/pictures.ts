import type { Graph, RenderPlugin } from "@shikanime-studio/images";
import {
  overlaysOf,
  paramValues,
  pictureControlOf,
} from "@shikanime-studio/images";
import { Effect, Schema } from "effect";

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
  Effect.promise(async () => {
    const bytes = await picture.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash, 0, IdBytes), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  });

/** The pictures that show when these plugins draw a graph, each once. */
export function picturesIn(
  graph: Graph,
  plugins: readonly RenderPlugin[],
): readonly string[] {
  const drawing = plugins.flatMap((plugin) => {
    const control = pictureControlOf(plugin);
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
