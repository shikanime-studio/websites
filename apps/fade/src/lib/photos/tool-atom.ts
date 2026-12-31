import type { Writable } from "effect/reactivity/Atom";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { isPaintingAtom } from "../masks/brush-atoms";
import { isPickingAtom } from "../masks/range-atoms";
import { isEditingAtom } from "../workspace/workspace-atoms";

/** What a drag on the photo does, where it does not only move it. */
export type PhotoTool = "hand" | EditTool;
type EditTool = "heal" | "reshape" | "pick" | "paint";

/** What works on the photo. Each of them puts the others away. */
export const editToolAtom = make((get): EditTool | null => {
  if (get(isRetouchingAtom)) return "heal";
  if (get(isReshapingAtom)) return "reshape";
  if (get(isPickingAtom)) return "pick";
  return get(isPaintingAtom) ? "paint" : null;
});

/**
 * Whether the hand was taken, to move the photo whatever else is in use. Who
 * takes another tool, puts one away or leaves Edit is done with moving.
 */
export const isHandTakenAtom: Writable<boolean> = keepAlive(
  writable(
    (get) => {
      get(editToolAtom);
      get(isEditingAtom);
      return false;
    },
    (ctx, isTaken: boolean) => {
      // Only what has been read hears of the other tools.
      ctx.get(isHandTakenAtom);
      ctx.setSelf(isTaken && ctx.get(isEditingAtom));
    },
  ),
);

/** Whether a key is held down that lends the hand until it is let go. */
export const isHandLentAtom = make(false);

/** The tool in use. Under the hand, the other one waits. */
export const photoToolAtom = make((get): PhotoTool | null =>
  get(isHandTakenAtom) || get(isHandLentAtom) ? "hand" : get(editToolAtom),
);
