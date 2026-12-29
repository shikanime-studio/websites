import type { Spot } from "@shikanime-studio/images";
import { make } from "effect/reactivity/Atom";
import { globalLayerOf } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";

const noSpots: readonly Spot[] = [];

/** The spots of the photo on screen. They belong to the global overlay. */
export const spotsAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft;
  return (stack && globalLayerOf(stack).spots) ?? noSpots;
});
