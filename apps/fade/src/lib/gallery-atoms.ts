import type { FileItem } from "./fs";
import type { Drawing } from "./photo-atoms";
import { Effect } from "effect";
import { getOrElse, isSuccess } from "effect/reactivity/AsyncResult";
import { make, writable } from "effect/reactivity/Atom";
import { drawingAtom, galleryAtom } from "./photo-atoms";
import { directoryHandleAtom, selectedIndexAtom } from "./ui-atoms";

export interface GalleryView {
  files: ReadonlyArray<FileItem>;
  selectedIndex: number;
  selectedFile: FileItem | null;
}

/** True when `index` points at an entry of `count` items. */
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
 * until the directory scan settles. The index is clamped here rather than in a
 * hook, so a directory that shrinks can never leave the viewer on a missing
 * file.
 */
export const galleryViewAtom = make((get) =>
  Effect.gen(function* () {
    const handle = get(directoryHandleAtom);
    const files = yield* get.result(galleryAtom(handle));
    const stored = get(selectedIndexAtom);
    const selectedIndex = clampIndex(stored, files.length);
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
  (get) => get(selectedIndexAtom),
  (ctx, action: GalleryAction) => {
    const count = ctx.get(galleryFilesAtom).length;
    const current = ctx.get(selectedIndexAtom);
    const target =
      action._tag === "select"
        ? action.index
        : action._tag === "next"
          ? current + 1
          : current - 1;
    ctx.set(selectedIndexAtom, clampIndex(target, count));
  },
);
