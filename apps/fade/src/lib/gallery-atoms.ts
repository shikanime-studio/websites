import type { FileItem } from "./fs";
import type { Drawing } from "./photo-atoms";
import { Effect } from "effect";
import { getOrElse, isSuccess } from "effect/reactivity/AsyncResult";
import { make, writable } from "effect/reactivity/Atom";
import { drawingAtom, galleryAtom } from "./photo-atoms";
import {
  directoryHandleAtom,
  rememberedFolderAtom,
  selectedNameAtom,
} from "./ui-atoms";

export interface GalleryView {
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
    files.findIndex(({ handle }) => handle.name === name),
  );

/** The nearest index that points at one of `count` items. */
const clampIndex = (index: number, count: number): number =>
  Math.max(0, Math.min(index, count - 1));

/**
 * The listing as a plain array, readable from a write context. Before the
 * scan settles there is nothing to show yet, so it answers with no files.
 */
export const galleryFilesAtom = make((get) => {
  const handle = get(directoryHandleAtom);
  const result = get(galleryAtom(handle));
  return isSuccess(result) ? result.value : [];
});

/**
 * What the gallery shows, as an async atom so the viewer keeps suspending
 * until the last folder is found and the directory scan settles. The photo is
 * looked up here rather than in a hook, so a directory that shrinks can never
 * leave the viewer on a missing file.
 */
export const galleryViewAtom = make((get) =>
  Effect.gen(function* () {
    yield* get.result(rememberedFolderAtom);
    const handle = get(directoryHandleAtom);
    const files = yield* get.result(galleryAtom(handle));
    const selectedIndex = indexOfName(files, get(selectedNameAtom));
    return {
      files,
      selectedIndex,
      selectedFile: files[selectedIndex] ?? null,
    } satisfies GalleryView;
  }),
);

/** The file on screen, once the folder has been read. */
export const selectedItemAtom = make((get): FileItem | null => {
  const view = get(galleryViewAtom);
  return isSuccess(view) ? view.value.selectedFile : null;
});

/** The drawing of the selected photo, once there is one. */
export const selectedDrawingAtom = make((get): Drawing | null => {
  const item = get(selectedItemAtom);
  if (!item?.mimeType?.startsWith("image/")) return null;
  return getOrElse(get(drawingAtom(item)), () => null);
});

export type GalleryAction =
  | { readonly _tag: "select"; readonly index: number }
  | { readonly _tag: "next" }
  | { readonly _tag: "previous" };

/** Index transitions, clamped against the listing the viewer is looking at. */
export const galleryActionAtom = writable(
  (get) => indexOfName(get(galleryFilesAtom), get(selectedNameAtom)),
  (ctx, action: GalleryAction) => {
    const files = ctx.get(galleryFilesAtom);
    const current = indexOfName(files, ctx.get(selectedNameAtom));
    const target =
      action._tag === "select"
        ? action.index
        : action._tag === "next"
          ? current + 1
          : current - 1;
    const file = files[clampIndex(target, files.length)];
    if (file) ctx.set(selectedNameAtom, file.handle.name);
  },
);
