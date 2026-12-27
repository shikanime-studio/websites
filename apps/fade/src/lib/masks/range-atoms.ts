import type { Point } from "../photos/zoom";
import { inputOf, rangeOf } from "@shikanime-studio/images";
import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import { drawnGraph, filterSteps, layersIn } from "../edits/edit-graph";
import {
  editActionAtom,
  isCroppingAtom,
  isRetouchingAtom,
  pickModeAtom,
  selectedLayerAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { hasSteps } from "../workspace/workspaces";
import { colorsNear } from "./color-picks";

/** Whether pointing at the photo picks colors for the chosen step. */
export const isPickingAtom = make((get) => {
  const layer = get(selectedLayerAtom);
  const isBusy =
    !hasSteps(get(workspaceAtom)) || get(isCroppingAtom) || get(isRetouchingAtom);
  const canPick = layer?.visible === true && layer.range !== undefined;
  return !isBusy && canPick && get(pickModeAtom) !== null;
});

/** Large enough to tell colors apart, and small enough to even out noise. */
const PickLongEdge = 1024;

function pixelsOf(bitmap: ImageBitmap): Uint8ClampedArray {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, width, height).data;
}

export interface Pick {
  /** Where, as fractions of the frame. */
  readonly places: readonly Point[];
  /** Whether to add to the range, whatever the button says. */
  readonly isAdding: boolean;
}

/**
 * Take the colors at these places for the range of the chosen step. They are
 * read from what that step is given to change, and not from what is on screen,
 * where it may have changed them already.
 */
export const pickColorsAtom = engineRuntime.fn((pick: Pick, get) =>
  Effect.gen(function* () {
    const item = get(selectedItemAtom);
    const layer = get(selectedLayerAtom);
    if (!item || !layer?.range) return;
    const { id } = layer;
    const visible = filterSteps(get(stackAtom), (step) => step.visible);
    const place = layersIn(visible).findIndex((one) => one.id === id);
    const isAdding = pick.isAdding || get(pickModeAtom) === "add";
    const { photo } = yield* get.result(openPhotoAtom(item));
    const { bitmap } = yield* photo.render({
      overlays: inputOf(drawnGraph(visible), place),
      options: { longEdge: PickLongEdge },
    });
    const size = { width: bitmap.width, height: bitmap.height };
    const colors = colorsNear(pixelsOf(bitmap), size, pick.places);
    const now = get(selectedLayerAtom);
    // Another step may be chosen by now, or this one be for all colors again.
    if (colors.length === 0 || now?.id !== id || !now.range) return;
    const { softness, inverted } = now.range;
    const range = isAdding
      ? rangeOf(colors, now.range)
      : { ...rangeOf(colors), softness, inverted };
    get.set(editActionAtom, { _tag: "patchLayer", id, patch: { range } });
  }).pipe(
    Effect.tapError((error) =>
      Effect.logError("Could not read the colors of the photo:", error),
    ),
  ),
);
