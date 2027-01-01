import type { AtomContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Place } from "../projects/place";
import type { Filter, Trait } from "./filter";
import type { Order } from "./order";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { foundTimesAtom } from "../ratings/found-atoms";
import { NotRated } from "../ratings/ratings";
import { ratingsAtom } from "../ratings/ratings-atoms";
import { sceneOfAtom, showsScenesAtom } from "../scenes/scene-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { rememberShootAtom, verdictsAtom } from "../shoot/findings-atoms";
import { suggestedAtom } from "../shoot/suggest-atoms";
import { chosenAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import { editedKeysAtom } from "./edited-atoms";
import {
  asksFor,
  countAsked,
  isShown,
  NoFilter,
  typeOf,
  Views,
  withView,
} from "./filter";
import { ByName, inOrder } from "./order";

/** Which photos are shown and in which order, by a filter and by choice. */

const filterInAtom = keepAlive(
  make<{ readonly vfs: Place["vfs"]; readonly filter: Filter } | null>(null),
);

/** What the traits of a photo are, as far as this filter asks for them. */
function traitsBy(get: AtomContext, filter: Filter) {
  const ratings = get(ratingsAtom);
  const found = asksFor(filter, "found");
  if (found) get(rememberShootAtom);
  const verdicts = found ? get(verdictsAtom) : null;
  const suggested = filter.traits.has("suggested") ? get(suggestedAtom) : null;
  const edited = asksFor(filter, "edits") ? get(editedKeysAtom) : null;
  return ({ key, mimeType }: FileItem): ReadonlySet<Trait> =>
    new Set<Trait>([
      (ratings.get(key) ?? NotRated).flag,
      typeOf(mimeType),
      edited?.has(key) ? "edited" : "untouched",
      ...(suggested?.has(key) ? (["suggested"] as const) : []),
      ...(verdicts?.get(key)?.kinds ?? []),
    ]);
}

/** What comes first by the wanted order, with a smaller number. */
function valueBy(get: AtomContext, by: Order["by"]) {
  const ratings = get(ratingsAtom);
  switch (by) {
    case "name":
      return (_: FileItem, index: number) => index;
    case "date": {
      const times = get(foundTimesAtom);
      // Writing stars into a photo changes when it was written.
      return ({ key, modifiedAt }: FileItem) => times.get(key) ?? modifiedAt;
    }
    case "stars":
      return ({ key }: FileItem) => -(ratings.get(key)?.stars ?? 0) || null;
    case "quality": {
      get(rememberShootAtom);
      const verdicts = get(verdictsAtom);
      return ({ key }: FileItem) => {
        const quality = verdicts?.get(key)?.quality;
        return quality === undefined ? null : -quality;
      };
    }
  }
}

/** The order that was chosen, the same for every place. */
export const orderAtom = writable(
  (get): Order => get(settingsAtom).libraryOrder ?? ByName,
  (ctx, value: Order) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "libraryOrder", value }),
);

const currentFilterAtom = make((get): Filter => {
  const kept = get(filterInAtom);
  return kept && kept.vfs === get(openPlaceAtom)?.vfs ? kept.filter : NoFilter;
});

/** Tells whether this filter shows a file. */
function wantedBy(get: AtomContext, filter: Filter) {
  const ratings = get(ratingsAtom);
  const traitsOf = traitsBy(get, filter);
  return (file: FileItem): boolean => {
    const { stars } = ratings.get(file.key) ?? NotRated;
    const traits = traitsOf(file);
    return isShown({ name: file.name, stars, traits }, filter);
  };
}

/**
 * Puts the photos of each scene together, the first scene first. Only who wants
 * the latest photos first has the last one first.
 */
function byScene(get: AtomContext, { by, direction }: Order) {
  if (!get(showsScenesAtom)) return null;
  const sceneOf = get(sceneOfAtom);
  return (files: readonly FileItem[]) =>
    inOrder(
      files,
      by === "date" ? direction : "usual",
      ({ key }) => sceneOf.get(key)?.number ?? null,
    );
}

/** Leaves out what is not wanted of some files, and puts the rest in order. */
export const arrangeAtom = make((get) => {
  const filter = get(currentFilterAtom);
  const order = get(orderAtom);
  const { by, direction } = order;
  const inScenes = byScene(get, order);
  const isWhole = countAsked(filter) === 0;
  const isAsListed = by === "name" && direction === "usual";
  const isWanted = isWhole ? null : wantedBy(get, filter);
  const valueOf = isAsListed ? null : valueBy(get, by);
  return (files: readonly FileItem[]): readonly FileItem[] => {
    const wanted = isWanted ? files.filter(isWanted) : files;
    const ordered = valueOf ? inOrder(wanted, direction, valueOf) : wanted;
    return inScenes ? inScenes(ordered) : ordered;
  };
});

/** The files that are shown, readable from a write context. */
export const shownFilesAtom = make((get) =>
  get(arrangeAtom)(get(galleryFilesAtom)),
);

/** Each view, and how many files it shows with what else is asked for now. */
export const viewCountsAtom = make((get) => {
  const files = get(galleryFilesAtom);
  const filter = get(currentFilterAtom);
  return Views.map((view) => ({
    view,
    count: files.filter(wantedBy(get, withView(filter, view))).length,
  }));
});

/** How many files a filter leaves out. */
export const hiddenCountAtom = make(
  (get) => get(galleryFilesAtom).length - get(shownFilesAtom).length,
);

/**
 * Leaves no photo chosen or on screen that is not shown any more. Nobody would
 * see that edits go to it. The next one that is shown takes its place.
 */
export const settleShownAtom = writable(
  () => null,
  (ctx, before: readonly FileItem[]) => {
    const names = new Set(ctx.get(shownFilesAtom).map(({ name }) => name));
    const has = ({ name }: FileItem) => names.has(name);
    const chosen = ctx.get(chosenAtom);
    const name = ctx.get(selectedNameAtom);
    const at = Math.max(
      0,
      before.findIndex((file) => file.name === name),
    );
    const left = [...chosen.values()].filter(has);
    const among =
      left.length > 0 ? before.filter((file) => left.includes(file)) : before;
    const current = before[at];
    if (!current) return;
    const isThere = (file: FileItem) => has(file) && among.includes(file);
    const next = isThere(current)
      ? current
      : (before.slice(at + 1).find(isThere) ??
        before.slice(0, at).reverse().find(isThere));
    if (left.length < chosen.size) {
      ctx.set(chosenAtom, new Map(left.map((file) => [file.name, file])));
    }
    if (next && next.name !== name) ctx.set(selectedNameAtom, next.name);
  },
);

/** What is asked for in the open place. Another place starts without. */
export const filterAtom = writable(
  (get) => get(currentFilterAtom),
  (ctx, filter: Filter) => {
    const vfs = ctx.get(openPlaceAtom)?.vfs;
    if (!vfs) return;
    const before = ctx.get(shownFilesAtom);
    ctx.set(editedKeysAtom, "again");
    ctx.set(filterInAtom, { vfs, filter });
    ctx.set(settleShownAtom, before);
  },
);
