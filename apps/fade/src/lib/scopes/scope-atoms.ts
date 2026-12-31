import type { Rgb } from "@shikanime-studio/images";
import type { ScopeId } from "./scopes";
import { frontOf } from "@shikanime-studio/design/tiles/grid";
import { Equal } from "effect";
import { keepAlive, make, withEquality } from "effect/reactivity/Atom";
import { placedAtom } from "../workspace/panel-atoms";
import { shownToolAtom, workspaceAtom } from "../workspace/workspace-atoms";
import { knownScopes } from "./scopes";

/**
 * The scopes that are on screen, which are all that is counted: the panels that
 * are in front, or without any panels the tool that a phone shows.
 */
export const shownScopesAtom = make((get): readonly ScopeId[] => {
  const placed = get(placedAtom);
  if (!placed) {
    const { color } = get(shownToolAtom);
    const isOpen = get(workspaceAtom) === "color";
    return isOpen && color !== undefined ? knownScopes([color]) : [];
  }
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
