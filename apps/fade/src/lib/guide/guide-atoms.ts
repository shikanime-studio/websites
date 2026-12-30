import type { Spot } from "@shikanime-studio/guide";
import { readGuide } from "@shikanime-studio/app/guide";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { backIn, openIn, startOfTrail } from "./trail";

const trailAtom = keepAlive(make(startOfTrail));

export type GuideAction =
  | { readonly _tag: "open"; readonly spot: Spot.Spot }
  | { readonly _tag: "back" };

/** Where the panel is in the guide. It stays there while photos change. */
export const guideTrailAtom = writable(
  (get) => get(trailAtom),
  (ctx, action: GuideAction) => {
    const trail = ctx.get(trailAtom);
    ctx.set(
      trailAtom,
      action._tag === "open" ? openIn(trail, action.spot) : backIn(trail),
    );
  },
);

/** The text of a page, or null for one that there is not. */
export const guideTextAtom = family((path: string) => make(readGuide(path)));
