import type { Aspect } from "./crop";
import { framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  activeEditsAtom,
  editActionAtom,
  overlaysAtom,
} from "../edits/edits-atoms";
import { partIn } from "../edits/photo-parts";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import {
  cropOf,
  fitRatio,
  flipHorizontally,
  flipVertically,
  isAspect,
  ratioOf,
  turnClockwise,
  turnCounterclockwise,
  withoutCut,
} from "./crop";

/** The crop of the photo on screen, which has a step of its own. */
export const cropAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft ?? [];
  return cropOf({ crop: partIn(stack, "crop") ?? {} });
});

/** How large the photo is with its edits, at full size. */
export const editedSizeAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return photo && framingOf(get(overlaysAtom), get(pluginsAtom), photo).size;
});

/** How large it would be with all of its sides. */
const uncutSizeAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return (
    photo &&
    framingOf(withoutCut(get(overlaysAtom)), get(pluginsAtom), photo).size
  );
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
      if (isAspect(aspect)) ctx.set(chosenAspectAtom, aspect);
    }
  },
);
