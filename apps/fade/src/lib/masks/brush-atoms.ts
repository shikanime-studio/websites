import type { Point } from "../photos/zoom";
import type { Brush, BrushMask } from "./brush";
import { framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  editActionAtom,
  isCroppingAtom,
  isRetouchingAtom,
  overlaysAtom,
  selectedLayerAtom,
} from "../edits/edits-atoms";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { hasSteps } from "../workspace/workspaces";
import {
  continueStroke,
  defaultBrush,
  photoPlaceOf,
  startStroke,
} from "./brush";
import { isPickingAtom } from "./range-atoms";

/** The brush in hand, for every mask that is painted. */
export const brushAtom = keepAlive(make<Brush>(defaultBrush));

/** The mask that dragging over the photo paints, if there is one. */
const paintedMaskAtom = make((get): BrushMask | null => {
  const layer = get(selectedLayerAtom);
  // The brush is a tool of the workspaces that show what it paints on.
  const isBusy =
    !hasSteps(get(workspaceAtom)) ||
    get(isCroppingAtom) ||
    get(isRetouchingAtom) ||
    get(isPickingAtom);
  return !isBusy && layer?.visible && layer.mask.kind === "brush"
    ? layer.mask
    : null;
});

export const isPaintingAtom = make((get) => get(paintedMaskAtom) !== null);

export type PaintAction =
  | { readonly _tag: "start"; readonly at: Point; readonly erase: boolean }
  | { readonly _tag: "move"; readonly to: readonly Point[] }
  /** It was the first finger of a pinch. */
  | { readonly _tag: "undo" };

/** Paint at places in the frame, as fractions of it. */
export const paintActionAtom = writable(
  () => null,
  (ctx, action: PaintAction) => {
    const mask = ctx.get(paintedMaskAtom);
    const photo = ctx.get(selectedDrawingAtom);
    const id = ctx.get(selectedLayerAtom)?.id;
    if (!mask || !photo || id === undefined) return;
    const framing = framingOf(
      ctx.get(overlaysAtom),
      ctx.get(pluginsAtom),
      photo,
    );
    const placeOf = (at: Point) => photoPlaceOf(framing, at);
    const next = {
      start: ({ at, erase }: Extract<PaintAction, { _tag: "start" }>) =>
        startStroke(mask, { ...ctx.get(brushAtom), erase }, placeOf(at)),
      move: ({ to }: Extract<PaintAction, { _tag: "move" }>) =>
        continueStroke(mask, to.map(placeOf), photo),
      undo: () => ({ ...mask, strokes: mask.strokes.slice(0, -1) }),
    };
    const painted = next[action._tag](action as never);
    if (painted === mask) return;
    ctx.set(editActionAtom, {
      _tag: "patchLayer",
      id,
      patch: { mask: painted },
    });
  },
);
