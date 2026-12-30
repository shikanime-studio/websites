import type { Rgb } from "@shikanime-studio/images";
import type { ScopeId } from "./scopes";
import { Equal } from "effect";
import {
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { settingActionAtom, settingsAtom } from "../settings";
import { frontOf } from "../workspace/grid";
import { placedAtom } from "../workspace/panel-atoms";
import { initialScopes, knownScopes, toggleScope } from "./scopes";

/** The scopes that are switched on for a phone, changed by one at a time. */
export const chosenScopesAtom = writable(
  (get): readonly ScopeId[] =>
    knownScopes(get(settingsAtom).scopes ?? initialScopes),
  (ctx, id: ScopeId) => {
    const value = toggleScope(ctx.get(chosenScopesAtom), id);
    ctx.set(settingActionAtom, { _tag: "set", id: "scopes", value });
  },
);

/**
 * The scopes that are on screen, which are all that is counted: the panels that
 * are in front, or without any panels those that are switched on.
 */
export const shownScopesAtom = make((get): readonly ScopeId[] => {
  const placed = get(placedAtom);
  if (!placed) return get(chosenScopesAtom);
  return knownScopes(
    placed.spaces
      .filter(({ look }) => look === "open")
      .flatMap(({ space }) => frontOf(space) ?? []),
  );
}).pipe(withEquality<readonly ScopeId[]>(Equal.equals));

/** How much closer the vectorscope is looked at: most photos are near gray. */
export const isVectorscopeCloseAtom = keepAlive(make(false));

export interface PointedColor {
  readonly color: Rgb;
  /** Where in the photo, from left to right, as a fraction. */
  readonly x: number;
}

/** The color under the pointer, while it is over the photo. */
export const pointedColorAtom = make<PointedColor | null>(null);
