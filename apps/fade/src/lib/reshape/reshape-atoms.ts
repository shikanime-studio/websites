import type { ReshapeStroke } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import type { ReshapeTool } from "./reshape";
import { framingOf } from "@shikanime-studio/images";
import { Match } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { globalLayerOf } from "../edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  overlaysAtom,
} from "../edits/edits-atoms";
import { photoPlaceOf } from "../masks/brush";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import {
  continueReshape,
  defaultReshape,
  isReshaping,
  startReshape,
} from "./reshape";

/** What the next stroke does, and how much of it. */
export const reshapeToolAtom = keepAlive(make<ReshapeTool>(defaultReshape));

/** A push that has not gone anywhere yet, which is no edit. */
const pendingAtom = keepAlive(make<ReshapeStroke | null>(null));

const noStrokes: readonly ReshapeStroke[] = [];

/** What bends the photo on screen. It belongs to the global overlay. */
export const reshapeStrokesAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft;
  return (stack && globalLayerOf(stack).reshape) ?? noStrokes;
});

export type ReshapeAction =
  /** Bend from a place in the frame, and on to others, as fractions of it. */
  | { readonly _tag: "start"; readonly at: Point }
  | { readonly _tag: "move"; readonly to: readonly Point[] }
  | { readonly _tag: "end" }
  /** It was the first finger of a pinch. */
  | { readonly _tag: "undo" }
  /** The photo as it was. */
  | { readonly _tag: "clear" };

export const reshapeActionAtom = writable(
  () => null,
  (ctx, action: ReshapeAction) => {
    const photo = ctx.get(selectedDrawingAtom);
    if (!photo) return;
    // Strokes are places in what is shown, so without what already bends it.
    const { bent: _, ...framing } = framingOf(
      ctx.get(overlaysAtom),
      ctx.get(pluginsAtom),
      photo,
    );
    const placeOf = (at: Point) => photoPlaceOf(framing, at);
    const before = ctx.get(reshapeStrokesAtom);
    const pending = ctx.get(pendingAtom);
    const begun = pending ? [...before, pending] : before;
    const strokes = Match.valueTags(action, {
      start: ({ at }) =>
        startReshape(before, ctx.get(reshapeToolAtom), placeOf(at)),
      move: ({ to }) => continueReshape(begun, to.map(placeOf), photo),
      end: () => before,
      undo: () => (pending ? before : before.slice(0, -1)),
      clear: () => noStrokes,
    });
    const last = strokes.at(-1);
    const isWaiting = strokes !== before && last && !isReshaping(last);
    ctx.set(pendingAtom, isWaiting ? last : null);
    if (strokes === before || isWaiting) return;
    ctx.set(editActionAtom, { _tag: "reshape", strokes });
  },
);
