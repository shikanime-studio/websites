import type { FileItem } from "./fs";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { NoFilter } from "../library/filter";
import { filterAtom, shownFilesAtom } from "../library/shown-atoms";
import { chosenAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import { isPhoto } from "./fs";
import { galleryActionAtom, selectedItemAtom } from "./gallery-atoms";
import { galleryFilesAtom } from "./gallery-files-atom";

/** Choosing several photos, to change them together. */

export { isPhoto };

/** The photos that were chosen together, if more than the one on screen. */
export const chosenFilesAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenAtom);
  return get(galleryFilesAtom).filter(({ name }) => chosen.has(name));
});

/** The photos that are chosen, or only the one on screen. */
export const targetFilesAtom = make((get): readonly FileItem[] => {
  const shown = get(selectedItemAtom);
  const chosen = get(chosenFilesAtom);
  const files = chosen.length > 1 || !shown ? chosen : [shown];
  return files.filter(isPhoto);
});

const choosingInAtom = keepAlive(make<object | null>(null));

/** Whether a tap chooses one more, since the first photo was ticked. */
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

/** The photos that are ticked, also when that is only one. */
export const tickedFilesAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenFilesAtom);
  if (chosen.length > 1) return chosen;
  const shown = get(selectedItemAtom);
  return get(isChoosingAtom) && shown ? [shown] : [];
});

export interface PickAction {
  readonly index: number;
  /**
   * `one` more or less, or `all` from the photo on screen. `hold` is a finger
   * that stays on a photo: it starts choosing there, and then is for `all`.
   * `tick` also starts there, and then is for `one`. `visit` goes to a photo
   * that is chosen and keeps it, where a press would take it out.
   */
  readonly more?: "one" | "all" | "hold" | "tick" | "visit" | undefined;
}

/** What a press does: `start` choosing, `leave` it, go to the photo, or choose. */
const pressOf = (now: {
  readonly more: PickAction["more"];
  readonly isChoosing: boolean;
  readonly hasSeveral: boolean;
  readonly isShown: boolean;
  readonly isChosen: boolean;
}): "start" | "leave" | "show" | "one" | "all" => {
  const isLast = now.isChoosing && !now.hasSeveral && now.isShown;
  const oneMoreOrLess = isLast ? "leave" : "one";
  switch (now.more) {
    case "one":
      return oneMoreOrLess;
    case "all":
      return "all";
    case "hold":
      return now.isChoosing ? "all" : "start";
    case "tick":
      return now.hasSeveral || now.isChoosing ? oneMoreOrLess : "start";
    case "visit":
      return now.isChoosing && !now.isChosen && !now.isShown ? "one" : "show";
    case undefined:
      return now.isChoosing ? oneMoreOrLess : "show";
  }
};

/** As in a file manager: Control for one more or less, Shift for all between. */
export const howToPick = (keys: {
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
}): { readonly more: "one" | "all" | undefined } => {
  if (keys.shiftKey) return { more: "all" };
  return { more: keys.ctrlKey || keys.metaKey ? "one" : undefined };
};

/**
 * What a press on a photo beside the one on screen does, in a row or in rows:
 * without a key it goes there, and keeps those that are chosen.
 */
export const howToVisit = (
  keys: Parameters<typeof howToPick>[0],
): { readonly more: "one" | "all" | "visit" } => ({
  more: howToPick(keys).more ?? "visit",
});

/**
 * What a press on a photo of the Library does: it opens the photo, or chooses it
 * with others once one is ticked or with a key held.
 */
export const pressInLibrary = (press: {
  readonly more: "one" | "all" | undefined;
  readonly isChoosing: boolean;
}): "open" | "tick" | "all" => {
  if (press.more === "all") return "all";
  return press.isChoosing || press.more === "one" ? "tick" : "open";
};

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
    const before = ctx.get(chosenAtom);
    const how = pressOf({
      more,
      isChoosing: ctx.get(isChoosingAtom),
      hasSeveral: before.size > 1,
      isShown: picked.name === shown?.name,
      isChosen: before.has(picked.name),
    });
    if (how === "leave") {
      ctx.set(isChoosingAtom, false);
      return;
    }
    if (how === "start" || more === "tick") ctx.set(isChoosingAtom, true);
    if (how === "start" || how === "show" || !shown) {
      ctx.set(galleryActionAtom, { _tag: "select", index });
      return;
    }

    const chosen = new Map(before).set(shown.name, shown);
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
