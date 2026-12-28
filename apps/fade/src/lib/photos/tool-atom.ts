import { make } from "effect/reactivity/Atom";
import { isRetouchingAtom } from "../edits/edits-atoms";
import { isPaintingAtom } from "../masks/brush-atoms";
import { isPickingAtom } from "../masks/range-atoms";

/** What a click on the photo does, where it does not only move it. */
export type PhotoTool = "heal" | "pick" | "paint";

/** The tool in hand. Each of them puts the others away. */
export const photoToolAtom = make((get): PhotoTool | null => {
  if (get(isRetouchingAtom)) return "heal";
  if (get(isPickingAtom)) return "pick";
  return get(isPaintingAtom) ? "paint" : null;
});
