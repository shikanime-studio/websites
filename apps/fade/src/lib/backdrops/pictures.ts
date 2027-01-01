import type { Graph, RenderPlugin } from "@shikanime-studio/images";
import {
  isActive,
  madeControlOf,
  overlaysOf,
  paramValues,
  pictureControlOf,
} from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import { idOfContents } from "./picture-contents";

/** Pictures that edits draw with, such as a backdrop. Edits only name them. */

/** What edits draw with is not on this device. */
export class PictureMissing extends Schema.TaggedError<PictureMissing>()(
  "PictureMissing",
  { id: Schema.String },
) {}

/** The same for the same picture, on every device. */
export const pictureIdOf = (picture: Blob): Effect.Effect<string> =>
  Effect.flatMap(
    Effect.promise(() => picture.arrayBuffer()),
    idOfContents,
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
  const overlays = overlaysOf(graph);
  const shown = overlays.flatMap(({ modules, picture }) =>
    picture !== undefined &&
    drawing.some(
      ({ plugin, amount }) => paramValues(plugin, modules)[amount]! > 0,
    )
      ? [picture]
      : [],
  );
  // An effect that people added names its own.
  const own = plugins.flatMap((plugin) => {
    const { pictures = [] } = "pictures" in plugin ? plugin : {};
    const isShown =
      pictures.length > 0 &&
      overlays.some(({ modules }) => isActive(plugin, modules));
    return isShown ? pictures : [];
  });
  return [...new Set([...shown, ...own])];
}
