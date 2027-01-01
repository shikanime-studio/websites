import type { FileItem } from "../photos/fs";
import type { Section } from "./scenes";
import { writable } from "effect/reactivity/Atom";
import { shownFilesAtom } from "../library/shown-atoms";
import {
  chooseAtom,
  chooseFilesAtom,
  isChoosingAtom,
  tickedFilesAtom,
} from "../photos/chosen-atoms";

/** How many photos of a scene are ticked. */
export type Ticked = "all" | "some" | "none";

export const tickedOf = (
  files: readonly FileItem[],
  ticked: readonly FileItem[],
): Ticked => {
  const names = new Set(ticked.map(({ name }) => name));
  const count = files.filter(({ name }) => names.has(name)).length;
  if (count === 0) return "none";
  return count === files.length ? "all" : "some";
};

/**
 * Ticks the photos of a scene that are shown, besides those that are ticked. If
 * all of them are, it takes them out again.
 */
export const tickSceneAtom = writable(
  () => null,
  (ctx, { first, count }: Section) => {
    const files = ctx.get(shownFilesAtom);
    const ofScene = files.slice(first, first + count);
    const ticked = ctx.get(tickedFilesAtom);
    const isAll = tickedOf(ofScene, ticked) === "all";
    const wanted = new Set(
      isAll
        ? ticked.filter((file) => !ofScene.includes(file))
        : [...ticked, ...ofScene],
    );
    if (wanted.size === 0) {
      ctx.set(chooseAtom, "none");
      return;
    }
    ctx.set(
      chooseFilesAtom,
      files.filter((file) => wanted.has(file)),
    );
    ctx.set(isChoosingAtom, true);
  },
);
