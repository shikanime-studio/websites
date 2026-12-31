import type { Mask } from "@shikanime-studio/images";
import type { Layer } from "./edit-graph";
import type { PhotoEdits, PlaceKind } from "./edits";
import { everyColor, lens } from "@shikanime-studio/images";
import { layersIn } from "./edit-graph";
import {
  addStep,
  GlobalLayerId,
  lookOf,
  newMaskOf,
  numberedName,
  PlaceKinds,
  removeStep,
  setModules,
  updateLayer,
} from "./edits";
import { isPhotoPart } from "./photo-parts";

/**
 * Where a step works, which can change at any time: what it does stays. The
 * first step is for the whole photo, and other steps count on that, so what it
 * does goes into a step of its own once it is for a part.
 */

/** The part of the photo that an overlay is for. */
export const areaOf = ({ mask, range }: Layer): PlaceKind => {
  if (mask.kind !== "all") return mask.kind;
  return range ? "range" : "whole";
};

/** A crop or a lens is for the whole photo, whatever its step says. */
export const hasArea = (layer: Layer): boolean => !isPhotoPart(layer);

/** "Radial 1", which nobody typed. What a retouch is called is what it does. */
const Given = new RegExp(`^(${PlaceKinds.join("|")}) \\d+$`, "i");

/** The mask of this kind. What was turned inside out stays so. */
function maskFor(area: PlaceKind, old: Mask): Mask {
  const mask = newMaskOf(area);
  return mask.kind === "all" || old.kind === "all"
    ? mask
    : { ...mask, inverted: old.inverted };
}

function placed(layer: Layer, area: PlaceKind): Layer {
  const { range: old, ...others } = layer;
  // Which colors it is for can limit a mask further, and is an area alone.
  const kept = area === "whole" || areaOf(layer) === "range" ? undefined : old;
  const range = area === "range" ? (old ?? everyColor) : kept;
  return {
    ...others,
    mask: maskFor(area, layer.mask),
    ...(range && { range }),
  };
}

/** Give an overlay another area. The global one hands what it does to `newId`. */
export function placeLayer(
  edits: PhotoEdits,
  id: string,
  area: PlaceKind,
  newId: string,
): PhotoEdits {
  const layer = layersIn(edits.draft).find((one) => one.id === id);
  if (!layer || areaOf(layer) === area) return edits;
  if (id !== GlobalLayerId) {
    const { draft } = removeStep(edits, id);
    const name = Given.test(layer.name)
      ? numberedName(draft, area)
      : layer.name;
    return updateLayer(edits, id, (own) => ({ ...placed(own, area), name }));
  }
  const { spots: _, reshape: __, ...look } = layer;
  const own: Layer = {
    ...placed(look, area),
    id: newId,
    name: numberedName(edits.draft, area),
    modules: {},
  };
  const added = setModules(
    addStep(edits, own, GlobalLayerId),
    newId,
    lookOf(layer.modules),
  );
  // The photo was taken with one lens, all of it.
  const { [lens.id]: optics } = layer.modules;
  return updateLayer(
    setModules(added, GlobalLayerId, optics ? { [lens.id]: optics } : {}),
    GlobalLayerId,
    ({ picture: _picture, ...left }) => ({ ...left, opacity: 1 }),
  );
}
