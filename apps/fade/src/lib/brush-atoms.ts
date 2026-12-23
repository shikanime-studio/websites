import type { Brush, BrushMask } from "./brush";
import type { Point } from "./zoom";
import { framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  continueStroke,
  defaultBrush,
  photoPlaceOf,
  startStroke,
} from "./brush";
import {
  editActionAtom,
  isCroppingAtom,
  overlaysAtom,
  selectedLayerAtom,
} from "./edits-atoms";
import { selectedDrawingAtom } from "./gallery-atoms";
import { plugins } from "./plugins";
import { shownScaleAtom } from "./zoom-atoms";

/** The brush in hand, for every mask that is painted. */
export const brushAtom = keepAlive(make<Brush>(defaultBrush));

/** The mask that dragging over the photo paints, if there is one. */
const paintedMaskAtom = make((get): BrushMask | null => {
  const { mask, visible } = get(selectedLayerAtom);
  const canPaint = visible && !get(isCroppingAtom);
  return canPaint && mask.kind === "brush" ? mask : null;
});

export const isPaintingAtom = make((get) => get(paintedMaskAtom) !== null);

/** The radius of the brush on screen, in its pixels. */
export const brushRadiusAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  const scale = get(shownScaleAtom);
  return photo && scale && get(brushAtom).size * photo.height * scale;
});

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
    if (!mask || !photo) return;
    const framing = framingOf(ctx.get(overlaysAtom), plugins, photo);
    const placeOf = (at: Point) => photoPlaceOf(framing, at);
    const next = {
      start: ({ at, erase }: Extract<PaintAction, { _tag: "start" }>) =>
        startStroke(mask, { ...ctx.get(brushAtom), erase }, placeOf(at)),
      move: ({ to }: Extract<PaintAction, { _tag: "move" }>) =>
        continueStroke(mask, to.map(placeOf), photo),
      undo: () => ({ ...mask, strokes: mask.strokes.slice(0, -1) }),
    };
    const { id } = ctx.get(selectedLayerAtom);
    const painted = next[action._tag](action as never);
    if (painted === mask) return;
    ctx.set(editActionAtom, { _tag: "patchLayer", id, patch: { mask: painted } });
  },
);
