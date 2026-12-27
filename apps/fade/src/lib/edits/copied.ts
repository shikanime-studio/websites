import type { ModuleSettings } from "@shikanime-studio/images";
import type { Graph, Layer } from "./edit-graph";
import type { Author, PhotoEdits, Stamp } from "./edits";
import { Equal } from "effect";
import { withNewIds } from "./edit-graph";
import { GlobalLayerId, globalLayerOf, lookOf, replaceDraft } from "./edits";

/** Taking the edits of one photo to others, as data. */

/** What goes along with the settings of the whole photo, which always do. */
export interface PasteOptions {
  /** The masked overlays, in place of those the other photo has. */
  readonly overlays: boolean;
  readonly crop: boolean;
  readonly healing: boolean;
}

/** Those that suit another photo as it is. The rest is made for one. */
export const defaultPasteOptions: PasteOptions = {
  overlays: true,
  crop: false,
  healing: false,
};

/** All that `lookOf` leaves out: what is of one photo only. */
const cropOnly = (modules: ModuleSettings): ModuleSettings => {
  const look = lookOf(modules);
  return Object.fromEntries(
    Object.entries(modules).filter(([id]) => !(id in look)),
  );
};

const othersOf = (stack: Graph) =>
  stack.filter(({ id }) => id !== GlobalLayerId);

/** Two graphs that draw the same, whatever their steps are known by. */
const alike = (a: Graph, b: Graph) => {
  const unnamed = (graph: Graph) => withNewIds(graph, () => "");
  return Equal.equals(unnamed(a), unnamed(b));
};

/**
 * A new version of a photo with the edits of another. Its own edits stay in its
 * history. When it already looks that way, it is left as it was.
 */
export function pasteInto(
  edits: PhotoEdits,
  copied: Graph,
  options: PasteOptions,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
  const [from, own] = [globalLayerOf(copied), globalLayerOf(edits.draft)];
  const { spots } = options.healing ? from : own;
  const { spots: _, ...rest } = from;
  const pasted: Layer = {
    ...rest,
    modules: {
      ...lookOf(from.modules),
      ...cropOnly((options.crop ? from : own).modules),
    },
    ...(spots && { spots }),
  };
  const before = othersOf(edits.draft);
  const after = othersOf(copied);
  const overlays =
    !options.overlays || alike(before, after)
      ? before
      : withNewIds(after, stamp.id);
  const stack = [pasted, ...overlays];
  return replaceDraft(edits, stack, "Paste edits", stamp, author);
}

/** All from one place in a list to another, in either direction. */
export const rangeOf = <A>(list: readonly A[], from: number, to: number): A[] =>
  list.slice(Math.min(from, to), Math.max(from, to) + 1);
