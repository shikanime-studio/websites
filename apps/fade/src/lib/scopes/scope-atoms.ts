import type { Rgb } from "@shikanime-studio/images";
import type { ScopeId } from "./scopes";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { settingActionAtom, settingsAtom } from "../settings";
import { initialScopes, knownScopes, toggleScope } from "./scopes";

/** The scopes that are shown, changed by one at a time. */
export const shownScopesAtom = writable(
  (get): readonly ScopeId[] =>
    knownScopes(get(settingsAtom).scopes ?? initialScopes),
  (ctx, id: ScopeId) => {
    const value = toggleScope(ctx.get(shownScopesAtom), id);
    ctx.set(settingActionAtom, { _tag: "set", id: "scopes", value });
  },
);

/** How much closer the vectorscope is looked at: most photos are near gray. */
export const isVectorscopeCloseAtom = keepAlive(make(false));

export interface PointedColor {
  readonly color: Rgb;
  /** Where in the photo, from left to right, as a fraction. */
  readonly x: number;
}

/** The color under the pointer, while it is over the photo. */
export const pointedColorAtom = make<PointedColor | null>(null);
