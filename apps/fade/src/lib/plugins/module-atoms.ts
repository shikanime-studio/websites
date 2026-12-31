import { listedPlugins } from "@shikanime-studio/effects/listed";
import { make, withEquality } from "effect/reactivity/Atom";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { sharedModulesAtom } from "../market/market-atoms";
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
    market: [...listedPlugins, ...get(sharedModulesAtom)],
  }),
).pipe(withEquality(sameItems));
