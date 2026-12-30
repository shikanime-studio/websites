import type { AddedEffect, RenderPlugin } from "@shikanime-studio/images";
import type { OwnEffect } from "./own-effects";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, make, withEquality } from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { knowPlugins } from "../plugins/plugins";
import { sameItems } from "../same-items";
import { pluginOf } from "./own-effects";
import { listOwnEffects } from "./own-effects-store";

/** The effects that people added, as Fade works with them. */

const storedAtom = keepAlive(make(listOwnEffects));

/** Until then, a change of them would leave out those that are kept. */
export const effectsLoaded = (registry: AtomRegistry.AtomRegistry) =>
  Effect.ignore(AtomRegistry.getResult(registry, storedAtom), { log: true });

/** All of them once one was added, changed or removed. */
export const changedEffectsAtom = keepAlive(
  make<readonly OwnEffect[] | null>(null),
);

export const ownEffectsAtom = make(
  (get): readonly OwnEffect[] =>
    get(changedEffectsAtom) ??
    AsyncResult.getOrElse(get(storedAtom), (): readonly OwnEffect[] => []),
).pipe(withEquality(sameItems));

/** Those that can draw. An unfinished one goes on as it last was. */
export const addedEffectsAtom = make((get): readonly AddedEffect[] =>
  get(ownEffectsAtom).flatMap(({ effect }) => (effect ? [effect] : [])),
).pipe(withEquality(sameItems));

export const addedPluginsAtom = keepAlive(
  make((get): readonly RenderPlugin[] => {
    const plugins = get(addedEffectsAtom).map(pluginOf);
    // Edits are read and changed outside of any atom.
    knowPlugins(plugins);
    return plugins;
  }),
);
