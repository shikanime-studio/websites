import type { FileItem } from "./fs";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { NoFilter } from "../library/filter";
import { filterAtom, shownFilesAtom } from "../library/shown-atoms";
import { chosenAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import { galleryActionAtom, selectedItemAtom } from "./gallery-atoms";
import { galleryFilesAtom } from "./gallery-files-atom";

/** Choosing several photos, to change them together. */

export { isPhoto } from "./fs";

/** The photos that were chosen together, if more than the one on screen. */
export const chosenFilesAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenAtom);
  return get(galleryFilesAtom).filter(({ name }) => chosen.has(name));
});

const choosingInAtom = keepAlive(make<object | null>(null));

/** Whether a tap chooses one more, for who has no keys to hold. */
export const isChoosingAtom = writable(
  (get) => {
    const vfs = get(choosingInAtom);
    return vfs !== null && vfs === get(openPlaceAtom)?.vfs;
  },
  (ctx, isChoosing: boolean) =>
    ctx.set(
      choosingInAtom,
      (isChoosing && ctx.get(openPlaceAtom)?.vfs) || null,
    ),
);

export interface PickAction {
  readonly index: number;
  /**
   * `one` more or less, or `all` from the photo on screen. `hold` is a finger
   * that stays on a photo: it starts choosing there, and then is for `all`.
   */
  readonly more?: "one" | "all" | "hold" | undefined;
}

/** As in a file manager: Control for one more or less, Shift for all between. */
export const howToPick = (keys: {
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
}): Pick<PickAction, "more"> => {
  if (keys.shiftKey) return { more: "all" };
  return { more: keys.ctrlKey || keys.metaKey ? "one" : undefined };
};

/**
 * Whether a tap opens the photo: a finger has no double click, so it is the tap
 * on the one that is marked already. While several are chosen it is about those.
 */
export const opensOnTap = (tap: {
  readonly pointerType: string | undefined;
  readonly isSelected: boolean;
  readonly isChoosing: boolean;
  readonly chosen: number;
}): boolean =>
  tap.pointerType === "touch" &&
  tap.isSelected &&
  !tap.isChoosing &&
  tap.chosen === 0;

/** All from one place in a list to another, in either direction. */
export const rangeOf = <A>(list: readonly A[], from: number, to: number): A[] =>
  list.slice(Math.min(from, to), Math.max(from, to) + 1);

/** Go to a photo, or choose it together with others. */
export const pickAtom = writable(
  () => null,
  (ctx, { index, more }: PickAction) => {
    const files = ctx.get(shownFilesAtom);
    const shown = ctx.get(selectedItemAtom);
    const picked = files[index];
    if (!picked) return;
    const isChoosing = ctx.get(isChoosingAtom);
    const startsHere = more === "hold" && !isChoosing;
    if (startsHere) ctx.set(isChoosingAtom, true);
    const how =
      more === "hold" ? "all" : (more ?? (isChoosing ? "one" : undefined));
    if (startsHere || !how || !shown) {
      ctx.set(galleryActionAtom, { _tag: "select", index });
      return;
    }

    const chosen = new Map(ctx.get(chosenAtom)).set(shown.name, shown);
    let next = shown;
    if (how === "all") {
      const range = rangeOf(files, files.indexOf(shown), index);
      for (const file of range) chosen.set(file.name, file);
    } else if (!chosen.has(picked.name)) {
      chosen.set(picked.name, picked);
    } else if (chosen.size > 1) {
      chosen.delete(picked.name);
      // One of them is always on screen: the nearest that is left.
      const distance = ({ name }: FileItem) =>
        Math.abs(files.findIndex((file) => file.name === name) - index);
      if (picked.name === shown.name) {
        next = [...chosen.values()].reduce((a, b) =>
          distance(b) < distance(a) ? b : a,
        );
      }
    }
    ctx.set(chosenAtom, chosen);
    ctx.set(selectedNameAtom, next.name);
  },
);

/** Choose every photo that is shown, or go back to the one on screen. */
export const chooseAtom = writable(
  () => null,
  (ctx, which: "all" | "none") => {
    if (which === "none") {
      ctx.set(chosenAtom, new Map());
      ctx.set(isChoosingAtom, false);
      return;
    }
    const shown = ctx.get(selectedItemAtom);
    if (!shown) return;
    const files = ctx.get(shownFilesAtom);
    ctx.set(chosenAtom, new Map(files.map((file) => [file.name, file])));
    ctx.set(selectedNameAtom, shown.name);
  },
);

/**
 * Choose these photos, or go to the one there is. A filter that hides some of
 * them ends.
 */
export const chooseFilesAtom = writable(
  () => null,
  (ctx, files: readonly FileItem[]) => {
    const [first] = files;
    if (!first) return;
    const visible = new Set(ctx.get(shownFilesAtom).map(({ name }) => name));
    if (!files.every(({ name }) => visible.has(name))) {
      ctx.set(filterAtom, NoFilter);
    }
    const shown = ctx.get(selectedItemAtom);
    // It stays on screen when it is one of them.
    const next = files.find(({ name }) => name === shown?.name) ?? first;
    const several = files.length > 1 ? files : [];
    ctx.set(chosenAtom, new Map(several.map((file) => [file.name, file])));
    ctx.set(selectedNameAtom, next.name);
  },
);

/** Choose the photos that are shown and were not chosen, instead of those. */
export const chooseOthersAtom = writable(
  () => null,
  (ctx, _: void) => {
    const shown = ctx.get(selectedItemAtom);
    const chosen = ctx.get(chosenAtom);
    ctx.set(
      chooseFilesAtom,
      ctx
        .get(shownFilesAtom)
        .filter(({ name }) => !chosen.has(name) && name !== shown?.name),
    );
  },
);
