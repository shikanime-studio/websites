import type {
  LensCorrection,
  LensProfile,
  Overlay,
  Size,
} from "@shikanime-studio/images";
import type { Graph } from "../edits/edit-graph";
import { lens, lensOf } from "@shikanime-studio/images";
import { globalLayer } from "../edits/edits";
import { holderOf } from "../edits/photo-parts";

/** What is undone of what the lens of a photo did. Crops are of what is left. */

type Settings = Readonly<Record<string, number>>;

/** An overlay with only the lens that a graph has, and these settings in it. */
export function lensOverlay(graph: Graph, settings: Settings = {}): Overlay {
  const holder = holderOf(graph, "lens");
  const own = holder?.visible ? holder.modules[lens.id] : undefined;
  return { ...globalLayer, modules: { [lens.id]: { ...own, ...settings } } };
}

export const correctionIn = (
  graph: Graph,
  photo: Size & { readonly lens?: LensProfile | undefined },
  settings?: Settings,
): LensCorrection | undefined =>
  lensOf([lensOverlay(graph, settings)], [lens], photo);
