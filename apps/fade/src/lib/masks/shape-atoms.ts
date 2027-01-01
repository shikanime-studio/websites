import type { Layer } from "../edits/edit-graph";
import type { ShapeView } from "./shape-view";
import type { ShapedMask } from "./shapes";
import { Equal } from "effect";
import { make, withEquality } from "effect/reactivity/Atom";
import { filterSteps, layersIn } from "../edits/edit-graph";
import {
  hasMaskAtom,
  selectedLayerAtom,
  shownUpToAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { shownFramingAtom } from "../photos/framing-atoms";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { editToolAtom } from "../photos/tool-atom";
import { shownPlaceAtom } from "../photos/zoom-atoms";
import { spotsAtom } from "../retouch/spots-atom";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { hasSteps } from "../workspace/workspaces";
import { isShaped } from "./shapes";

/** A step whose mask has a shape, and so a place on the photo. */
export interface ShapedStep extends Pick<Layer, "id" | "name"> {
  readonly mask: ShapedMask;
}

export interface ShownShapes {
  /** The chosen step, if it has a shape to pull at. */
  readonly chosen: ShapedStep | null;
  /** The others, to choose from. */
  readonly others: readonly ShapedStep[];
}

/** The shapes that lie over the photo, while its edits and no other tool do. */
export const shownShapesAtom = make((get): ShownShapes => {
  const isBusy =
    !hasSteps(get(workspaceAtom)) ||
    get(shownUpToAtom) !== null ||
    get(editToolAtom) !== null;
  if (isBusy) return { chosen: null, others: [] };
  const visible = filterSteps(get(stackAtom), (step) => step.visible);
  const steps = layersIn(visible).flatMap(({ id, name, mask }) =>
    isShaped(mask) ? [{ id, name, mask }] : [],
  );
  const chosen = get(selectedLayerAtom)?.id;
  return {
    chosen: steps.find(({ id }) => id === chosen) ?? null,
    others: steps.filter(({ id }) => id !== chosen),
  };
}).pipe(withEquality(Equal.equals));

/** Whether there is anything to draw over the photo, or to put away. */
export const hasMarksAtom = make((get): boolean => {
  const { chosen, others } = get(shownShapesAtom);
  const hasSpots = get(editToolAtom) === "heal" && get(spotsAtom).length > 0;
  return chosen !== null || others.length > 0 || hasSpots || get(hasMaskAtom);
});

/** How to find places of the photo on the screen; `null` until it is drawn. */
export const shapeViewAtom = make((get): ShapeView | null => {
  const photo = get(selectedDrawingAtom);
  const framing = get(shownFramingAtom);
  const shown = get(shownPlaceAtom);
  if (!photo || !framing || !shown) return null;
  const { place, ratio } = shown;
  return { framing, aspect: photo.width / photo.height, drawn: place, ratio };
});
