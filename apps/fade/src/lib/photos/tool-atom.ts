import { make } from "effect/reactivity/Atom";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { isPaintingAtom } from "../masks/brush-atoms";
import { isPickingAtom } from "../masks/range-atoms";

/** What a drag on the photo does, where it does not only move it. */
export type PhotoTool = "hand" | EditTool;
type EditTool = "heal" | "reshape" | "pick" | "paint";

/** What works on the photo. Each of them puts the others away. */
const editToolAtom = make((get): EditTool | null => {
  if (get(isRetouchingAtom)) return "heal";
  if (get(isReshapingAtom)) return "reshape";
  if (get(isPickingAtom)) return "pick";
  return get(isPaintingAtom) ? "paint" : null;
});

/** Whether a key is held down that lends the hand until it is let go. */
export const isHandLentAtom = make(false);

/** The tool in use. Under the hand, the other one waits. */
export const photoToolAtom = make((get): PhotoTool | null =>
  get(isHandLentAtom) ? "hand" : get(editToolAtom),
);
