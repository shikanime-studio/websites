import type { Changes } from "../edits/plot-points";
import type { Point } from "../photos/zoom";
import type { PullTarget, Went } from "./pull";
import { Effect } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { chosenPointAtom, editActionAtom } from "../edits/edits-atoms";
import { colorGiven, logUnread, pickForCurveAtom } from "../masks/range-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { HoldEvent, holdMachine } from "./hold";
import { gripOf, undoOf } from "./pull";
import { Tone } from "./targets";

/** What a drag on the photo changes, the next time too. */
export const pullTargetAtom = keepAlive(make<PullTarget>(Tone));

/** The press on the photo that changes it now, if there is one. */
export const holdAtom = keepAlive(holdMachine());

const applyAtom = writable(
  () => null,
  (ctx, { module, changes }: { module: string; changes: Changes }) => {
    for (const [param, value] of Object.entries(changes)) {
      ctx.set(editActionAtom, { _tag: "adjust", module, param, value });
    }
  },
);

/** Sets what the hold came to. */
const followAtom = writable(
  () => null,
  (ctx, _: null) => {
    const hold = ctx.get(holdAtom);
    if (hold._tag !== "Holding") return;
    const { held, went } = hold;
    const { changes } = held.grip.pull(went);
    ctx.set(applyAtom, { module: held.module, changes });
  },
);

/** Looks for what there is to hold at a place of the photo. */
export const graspAtom = engineRuntime.fn(
  Effect.fnUntraced(
    function* (at: Point, get) {
      const target = get(pullTargetAtom);
      const given = yield* colorGiven(get, target.module, [at]);
      const before = get(holdAtom);
      if (!given || before._tag !== "Waiting") {
        get.set(holdAtom, HoldEvent.Cancel());
        return;
      }
      const { plugin, values, color } = given;
      const grip = gripOf(plugin, target, values, color);
      const held = grip && {
        ...{ grip, module: plugin.id, undo: undoOf(grip, values) },
      };
      get.set(holdAtom, HoldEvent.Grasp({ held }));
      if (target.kind === "curve") {
        const { slot } = grip ?? {};
        get.set(
          chosenPointAtom,
          slot === undefined ? null : { curve: target, slot },
        );
      }
      if (!held) return;
      // It went on, or was even let go, while the color was read.
      const { changes } = grip.pull(before.went);
      get.set(applyAtom, { module: plugin.id, changes });
    },
    logUnread,
    // It can be pressed again.
    (reading, _at, get) =>
      Effect.onError(reading, () =>
        Effect.sync(() => get.set(holdAtom, HoldEvent.Cancel())),
      ),
  ),
);

export type PullAction =
  | { readonly _tag: "press"; readonly at: Point }
  | { readonly _tag: "move"; readonly went: Went }
  | { readonly _tag: "release" }
  /** It was pressed and not dragged: a curve gets a point for the color. */
  | { readonly _tag: "click"; readonly at: Point }
  /** It was the first finger of a pinch. */
  | { readonly _tag: "cancel" };

/** What a pointer on the photo does to its colors. */
export const pullActionAtom = writable(
  () => null,
  (ctx, action: PullAction) => {
    switch (action._tag) {
      case "press":
        ctx.set(holdAtom, HoldEvent.Press({ at: action.at }));
        ctx.set(graspAtom, action.at);
        return;
      case "move":
        ctx.set(holdAtom, HoldEvent.Move({ went: action.went }));
        ctx.set(followAtom, null);
        return;
      case "release":
        ctx.set(holdAtom, HoldEvent.Release());
        return;
      case "click": {
        ctx.set(holdAtom, HoldEvent.Cancel());
        const target = ctx.get(pullTargetAtom);
        if (target.kind !== "curve") return;
        ctx.set(pickForCurveAtom, { places: [action.at], curve: target });
        return;
      }
      case "cancel": {
        const hold = ctx.get(holdAtom);
        ctx.set(holdAtom, HoldEvent.Cancel());
        if (hold._tag !== "Holding") return;
        const { module, undo } = hold.held;
        ctx.set(applyAtom, { module, changes: undo });
      }
    }
  },
);
