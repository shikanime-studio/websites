import { make, withEquality } from "effect/reactivity/Atom";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { presetsAtom } from "../presets/presets";
import { sameItems } from "../same-items";
import { listModules } from "./modules";
import { ownParts } from "./own-parts";

/** Every module there is, on or off, and those that there are to add. */
export const modulesAtom = make((get) =>
  listModules({
    effects: get(ownEffectsAtom),
    presets: get(presetsAtom),
    parts: ownParts,
  }),
).pipe(withEquality(sameItems));
