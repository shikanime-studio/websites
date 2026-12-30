import type { Spot } from "@shikanime-studio/images";
import { make } from "effect/reactivity/Atom";
import { activeEditsAtom } from "../edits/edits-atoms";
import { partIn } from "../edits/photo-parts";

const noSpots: readonly Spot[] = [];

/** The spots of the photo on screen. They have a step of their own. */
export const spotsAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft;
  return (stack && partIn(stack, "heal")) ?? noSpots;
});
