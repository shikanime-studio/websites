import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { AtomContext } from "effect/reactivity/Atom";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { family, make, withEquality } from "effect/reactivity/Atom";
import { ownActionsAtom } from "../actions/own-actions";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { liveModulesAtom } from "../live/live-modules";
import { linkedModuleAtom, sharedModulesAtom } from "../market/market-atoms";
import { presetsAtom } from "../presets/presets";
import { sameItems } from "../same-items";
import { listModules } from "./modules";
import { ownParts } from "./own-parts";

const listing = (get: AtomContext, linked: ListedPlugin | undefined) =>
  listModules({
    actions: get(ownActionsAtom),
    effects: get(ownEffectsAtom),
    live: get(liveModulesAtom),
    presets: get(presetsAtom),
    parts: ownParts,
    market: [...listedPlugins, ...get(sharedModulesAtom)],
    linked,
  });

/** Every module there is, on or off, and those that there are to add. */
export const modulesAtom = make((get) => listing(get, undefined)).pipe(
  withEquality(sameItems),
);

/** The same on the page of one, which is there too for who has its link. */
export const modulesAtAtom = family((module: string) =>
  make((get) => {
    const linked = getOrElse(get(linkedModuleAtom(module)), () => null);
    return listing(get, linked?.listed);
  }).pipe(withEquality(sameItems)),
);

/** The address of what people added, by the id of its tool or its panel. */
export const addressAtom = family((switchId: string) =>
  make((get) => {
    const added = listModules({
      actions: get(ownActionsAtom),
      effects: get(ownEffectsAtom),
      live: get(liveModulesAtom),
      presets: get(presetsAtom),
      market: [],
    });
    const one = added.find(
      (module) => module._tag !== "new" && module.switchId === switchId,
    );
    return one?.id ?? switchId;
  }),
);
