import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { FnContext, Type } from "effect/reactivity/Atom";
import type { PeopleExtra } from "../people/people-atoms";
import type { Place } from "../projects/place";
import type { FileItem } from "./fs";
import type { Drawing } from "./photo-atoms";
import { NoGpu } from "@shikanime-studio/images";
import { Cause, Effect } from "effect";
import {
  getOrElse,
  initial,
  isFailure,
  isSuccess,
  map,
} from "effect/reactivity/AsyncResult";
import { fn, make, writable } from "effect/reactivity/Atom";
import { arrangeAtom, shownFilesAtom } from "../library/shown-atoms";
import {
  knownBodiesAtom,
  knownHandsAtom,
  knownPeopleAtom,
} from "../people/people-atoms";
import { isSamePlace } from "../projects/place";
import {
  chosenAtom,
  openPlaceAtom,
  rememberedFolderAtom,
  selectedNameAtom,
} from "../ui-atoms";
import { drawingAtom, galleryAtom, listingAtom } from "./photo-atoms";

export { galleryFilesAtom } from "./gallery-files-atom";

export interface GalleryView {
  /** Those that the filter shows, in the order that was chosen. */
  files: ReadonlyArray<FileItem>;
  selectedIndex: number;
  selectedFile: FileItem | null;
}

/** Where a photo is among the files. One that is gone gives way to the first. */
export const indexOfName = (
  files: ReadonlyArray<FileItem>,
  name: string | null,
): number =>
  Math.max(
    0,
    files.findIndex((file) => file.name === name),
  );

/** The nearest index that points at one of `count` items. */
const clampIndex = (index: number, count: number): number =>
  Math.max(0, Math.min(index, count - 1));

/** The files of a place, and which place that was. */
const placeViewAtom = make((get) =>
  Effect.gen(function* () {
    yield* get.result(rememberedFolderAtom);
    const place = get(openPlaceAtom);
    const files = yield* get.result(galleryAtom(place));
    return { place, files };
  }),
);

/**
 * What the gallery shows, as an async atom so the viewer keeps suspending
 * until the last folder is found and the directory scan settles. The photo is
 * looked up here rather than in a hook, so a directory that shrinks can never
 * leave the viewer on a missing file.
 *
 * A place that is read again stays on screen meanwhile. Another one does not:
 * its photos would take the edits that are meant for the place that opens.
 */
export const galleryViewAtom = make((get): AsyncResult<GalleryView> => {
  const result = get(placeViewAtom);
  const isOfAnother =
    isSuccess(result) && !isSamePlace(result.value.place, get(openPlaceAtom));
  if (isOfAnother) return initial(true);
  const arrange = get(arrangeAtom);
  const name = get(selectedNameAtom);
  return map(result, (listed) => {
    const files = arrange(listed.files);
    const selectedIndex = indexOfName(files, name);
    const selectedFile = files[selectedIndex] ?? null;
    return { files, selectedIndex, selectedFile };
  });
});

/** The open place when it does not answer, such as a drive without a network. */
export const silentPlaceAtom = make((get): Place | null => {
  const place = get(openPlaceAtom);
  if (!place) return null;
  const listing = get(listingAtom(place));
  return isFailure(listing) && !listing.waiting ? place : null;
});

/** The file on screen, once the folder has been read. */
export const selectedItemAtom = make((get): FileItem | null => {
  const view = get(galleryViewAtom);
  return isSuccess(view) ? view.value.selectedFile : null;
});

/** Something about the people in the selected photo, if that is a picture. */
const ofSelected = (known: typeof knownPeopleAtom) =>
  make((get): Type<ReturnType<typeof knownPeopleAtom>> => {
    const item = get(selectedItemAtom);
    return item?.mimeType?.startsWith("image/") ? get(known(item)) : initial();
  });

/** Who is in the selected photo. Asking for it is what makes Fade look. */
export const selectedPeopleAtom = ofSelected(knownPeopleAtom);

/** The same with their bodies, which are looked for once this is asked. */
export const selectedBodiesAtom = ofSelected(knownBodiesAtom);

/** The same with their hands. */
export const selectedHandsAtom = ofSelected(knownHandsAtom);

/** What something more of them is asked with, if it is anything more. */
export const selectedWith = (extra: PeopleExtra | null) => {
  if (extra === "bodies") return selectedBodiesAtom;
  return extra === "hands" ? selectedHandsAtom : selectedPeopleAtom;
};

/** The drawing of the selected photo, once there is one. */
export const selectedDrawingAtom = make((get): Drawing | null => {
  const item = get(selectedItemAtom);
  if (!item?.mimeType?.startsWith("image/")) return null;
  return getOrElse(get(drawingAtom(item)), () => null);
});

/** Whether it can't be drawn because this browser has no WebGPU. */
export const hasNoGpuAtom = make((get): boolean => {
  const item = get(selectedItemAtom);
  if (!item?.mimeType?.startsWith("image/")) return false;
  const drawing = get(drawingAtom(item));
  return isFailure(drawing) && Cause.squash(drawing.cause) instanceof NoGpu;
});

/** What the scopes show of it. */
export const scopesAtom = make(
  (get) => get(selectedDrawingAtom)?.scopes ?? null,
);

export type GalleryAction =
  | { readonly _tag: "select"; readonly index: number }
  | { readonly _tag: "next" }
  | { readonly _tag: "previous" };

/**
 * Index transitions, clamped against the listing the viewer is looking at. With
 * photos chosen together, the next is the next of those.
 */
export const galleryActionAtom = writable(
  (get) => indexOfName(get(shownFilesAtom), get(selectedNameAtom)),
  (ctx, action: GalleryAction) => {
    const files = ctx.get(shownFilesAtom);
    const chosen = ctx.get(chosenAtom);
    const among =
      action._tag === "select" || chosen.size === 0
        ? files
        : files.filter(({ name }) => chosen.has(name));
    const current = indexOfName(among, ctx.get(selectedNameAtom));
    const target =
      action._tag === "select"
        ? action.index
        : action._tag === "next"
          ? current + 1
          : current - 1;
    const file = among[clampIndex(target, among.length)];
    if (!file) return;
    if (!chosen.has(file.name)) ctx.set(chosenAtom, new Map());
    ctx.set(selectedNameAtom, file.name);
  },
);

/** Takes photos out of a place of Fade's own, with the files beside them. */
export const removeCopiesAtom = fn(
  Effect.fnUntraced(function* (photos: readonly FileItem[], get: FnContext) {
    const place = get(openPlaceAtom);
    if (!place?.isOwn) return;
    const files = get(shownFilesAtom);
    const names = new Set(photos.map(({ name }) => name));
    const index = files.findIndex(({ name }) => names.has(name));
    const next = [
      ...files.slice(index),
      ...files.slice(0, Math.max(0, index)).reverse(),
    ].find(({ name }) => !names.has(name));
    yield* Effect.forEach(
      photos.flatMap((photo) => [photo, ...photo.sidecars]),
      ({ id }) => place.vfs.remove(id),
    );
    get.set(selectedNameAtom, next?.name ?? null);
    get.refresh(listingAtom(place));
  }),
);
