import type { CropParams } from "@shikanime-studio/images";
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
  aspectOf,
  cropOf,
  fitRatio,
  flipHorizontally,
  flipVertically,
  hasShape,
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

/** The shape that was chosen, and the photo that it was chosen for. */
const chosenAspectAtom = keepAlive(
  make<{ readonly key: string; readonly aspect: Aspect } | null>(null),
);

/** The shape that the crop on screen has by itself. */
export const shownAspectAtom = make((get): Aspect => {
  const [crop, size] = [get(cropAtom), get(uncutSizeAtom)];
  return size ? aspectOf(crop, size) : "Free";
});

/** Keeps a shape for the photo on screen, which is not cut to it yet. */
export const keepAspectAtom = writable(
  () => null,
  (ctx, aspect: Aspect) => {
    const key = ctx.get(activeEditsAtom)?.key;
    if (key !== undefined) ctx.set(chosenAspectAtom, { key, aspect });
  },
);

/** The shape a crop keeps. Choosing one cuts the photo to it. */
export const aspectAtom = writable(
  (get): Aspect => {
    const chosen = get(chosenAspectAtom);
    const size = get(uncutSizeAtom);
    const isOfPhoto = chosen?.key === get(activeEditsAtom)?.key;
    // Going back to an older version can leave another shape than was chosen.
    return chosen &&
      isOfPhoto &&
      (!size || hasShape(get(cropAtom), size, chosen.aspect))
      ? chosen.aspect
      : get(shownAspectAtom);
  },
  (ctx, aspect: Aspect) => {
    ctx.set(keepAspectAtom, aspect);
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
  return size && ratioOf(get(aspectAtom), size);
});

/**
 * Changes the crop by hand. The shape that it starts with holds, so that a free
 * one doesn't catch on the shapes that it comes past.
 */
export const cropByHandAtom = writable(
  () => null,
  (ctx, patch: Partial<CropParams>) => {
    ctx.set(keepAspectAtom, ctx.get(aspectAtom));
    ctx.set(editActionAtom, { _tag: "crop", patch });
  },
);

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
    const aspect = ctx.get(aspectAtom);
    ctx.set(editActionAtom, { _tag: "crop", patch });
    // A tall crop is a wide one once it lies on its side.
    if (turn === "left" || turn === "right") {
      const turned = aspect.split(":").reverse().join(":");
      if (isAspect(turned)) ctx.set(keepAspectAtom, turned);
    }
  },
);
