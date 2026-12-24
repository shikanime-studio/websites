import type { Aspect } from "./crop";
import { framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  cropOf,
  fitRatio,
  flipHorizontally,
  flipVertically,
  ratioOf,
  turnClockwise,
  turnCounterclockwise,
  withoutCut,
} from "./crop";
import { globalLayer, GlobalLayerId } from "./edits";
import { activeEditsAtom, editActionAtom, overlaysAtom } from "./edits-atoms";
import { selectedDrawingAtom } from "./gallery-atoms";
import { plugins } from "./plugins";

/** The crop of the photo on screen. It belongs to the global overlay. */
export const cropAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft ?? [];
  const { modules } = stack.find(({ id }) => id === GlobalLayerId) ?? globalLayer;
  return cropOf(modules);
});

/** How large the photo is with its edits, at full size. */
export const editedSizeAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return photo && framingOf(get(overlaysAtom), plugins, photo).size;
});

/** How large it would be with all of its sides. */
const uncutSizeAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return photo && framingOf(withoutCut(get(overlaysAtom)), plugins, photo).size;
});

const chosenAspectAtom = keepAlive(make<Aspect>("Free"));

/** The shape a crop keeps. Choosing one cuts the photo to it. */
export const aspectAtom = writable(
  (get) => get(chosenAspectAtom),
  (ctx, aspect: Aspect) => {
    ctx.set(chosenAspectAtom, aspect);
    const size = ctx.get(uncutSizeAtom);
    const ratio = size && ratioOf(aspect, size);
    if (ratio) {
      const patch = fitRatio(ctx.get(cropAtom), ratio);
      ctx.set(editActionAtom, { _tag: "crop", patch });
    }
  },
);

export const cropRatioAtom = make((get) => {
  const size = get(uncutSizeAtom);
  return size && ratioOf(get(chosenAspectAtom), size);
});

const turnsOf = {
  left: turnCounterclockwise,
  right: turnClockwise,
  horizontally: flipHorizontally,
  vertically: flipVertically,
};
export type Turn = keyof typeof turnsOf;

/** Turn or flip the photo, and with it what is cut off. */
export const turnAtom = writable(
  () => null,
  (ctx, turn: Turn) => {
    const patch = turnsOf[turn](ctx.get(cropAtom));
    ctx.set(editActionAtom, { _tag: "crop", patch });
    // A tall crop is a wide one once it lies on its side.
    if (turn === "left" || turn === "right") {
      const aspect = ctx.get(chosenAspectAtom).split(":").reverse().join(":");
      ctx.set(chosenAspectAtom, aspect as Aspect);
    }
  },
);
