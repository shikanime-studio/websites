import type { ActionState } from "@shikanime-studio/design";
import type { Aspect } from "./crop";
import type { Closeness } from "./frame-people";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import { make, writable } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { stackAtom } from "../edits/edits-atoms";
import { targetFilesAtom } from "../photos/chosen-atoms";
import { selectedDrawingAtom, selectedItemAtom } from "../photos/gallery-atoms";
import { framingIn } from "./autocrop";
import {
  autocropAtom,
  Finding,
  knownPeopleAtom,
  lastFindingAtom,
  wantedCropAtom,
} from "./autocrop-atoms";
import { correctionIn } from "./corrected";
import { isWidest } from "./crop";
import {
  aspectAtom,
  cropAtom,
  cropRatioAtom,
  keepAspectAtom,
  shownAspectAtom,
} from "./crop-atoms";

/** What the crop on screen is, said by the crop itself. */

/** How close a crop is, or "custom" for any that someone made by hand. */
export type Framing = Closeness | "custom";

/** How close the photo on screen is cropped, as its crop says by itself. */
const shownFramingAtom = make((get): Framing => {
  const [crop, photo] = [get(cropAtom), get(selectedDrawingAtom)];
  const people = get(knownPeopleAtom).get(get(selectedItemAtom)?.key ?? "");
  const shapes = [get(aspectAtom), get(shownAspectAtom)];
  const wanted = { shapes, first: get(wantedCropAtom).close };
  const limits = PAGE_POLICY.autocrop;
  const framing =
    photo && people
      ? framingIn(
          crop,
          {
            ...{ photo, people, tilt: null },
            lens: correctionIn(get(stackAtom), photo),
          },
          wanted,
          limits,
        )
      : null;
  const isWhole = isWidest(crop, get(cropRatioAtom) ?? null);
  // Both can be true of a photo that is full of people.
  if (framing && (!isWhole || framing.close === wanted.first))
    return framing.close;
  return isWhole ? "all" : "custom";
});

/** How close the photo on screen is cropped, or is about to be. */
export const framingAtom = make((get): Framing => {
  const finding = get(lastFindingAtom);
  return get(autocropAtom).waiting && finding?._tag === "Frame"
    ? finding.close
    : get(shownFramingAtom);
});

/** Whether this is being looked for, and how the last time went. */
const stateOf = (tag: Finding["_tag"]) =>
  make((get): ActionState => {
    const isLast = get(lastFindingAtom)?._tag === tag;
    return isLast ? actionOfResult(get(autocropAtom)) : "rest";
  });

export const levelingAtom = stateOf("Level");
export const wallsAtom = stateOf("Walls");

/**
 * The shape that crops have. Another one keeps the people in the frame as they
 * were, and all chosen photos get it. A free one changes nothing by itself.
 */
export const shapeAtom = writable(
  (get): Aspect => {
    const finding = get(lastFindingAtom);
    const isShaping = finding?._tag === "Frame" || finding?._tag === "Shape";
    return get(autocropAtom).waiting && isShaping
      ? finding.shape
      : get(aspectAtom);
  },
  (ctx, shape: Aspect) => {
    const framing = ctx.get(framingAtom);
    const isOfPeople = framing !== "all" && framing !== "custom";
    const isForMany = ctx.get(targetFilesAtom).length > 1;
    if (shape === "Free" || (!isOfPeople && !isForMany)) {
      ctx.set(aspectAtom, shape);
      return;
    }
    ctx.set(keepAspectAtom, shape);
    ctx.set(
      autocropAtom,
      isOfPeople
        ? Finding.Frame({ close: framing, shape })
        : Finding.Shape({ shape }),
    );
  },
);
