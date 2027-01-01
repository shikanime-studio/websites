import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { FileItem } from "../photos/fs";
import { cannot } from "@shikanime-studio/mcp/answers";
import { Effect, Result } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { changeEdits } from "../edits/change-edits";
import { commit, isSaved, systemStamp } from "../edits/edits";
import { editsOfPhoto } from "../export/draw-photo";
import { editsKeyOf } from "../photos/fs";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { openPlaceAtom, waitingFolderAtom } from "../ui-atoms";

/** The photos as an assistant knows them, by ids that only this reads. */

export const galleryOf = Effect.fnUntraced(function* (registry: AtomRegistry) {
  const view = yield* getResult(registry, galleryViewAtom).pipe(
    Effect.mapError(() => cannot("The folder could not be read.")),
  );
  const folder = registry.get(openPlaceAtom);
  if (!folder) {
    return yield* cannot(
      registry.get(waitingFolderAtom)
        ? "The browser wants to ask before it reads the photos again. Ask the user to press Reopen in Fade."
        : "No project is open. Ask the user to open one in Fade.",
    );
  }
  return { ...view, folder: folder.name };
});

/** What an assistant calls a file. Only this knows what it is made from. */
export const idOf = ({ name }: FileItem) => name;

export const isPhoto = ({ mimeType }: FileItem) =>
  mimeType?.startsWith("image/") ?? false;

export const photoOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  id: string,
) {
  const gallery = yield* galleryOf(registry);
  const index = gallery.files.findIndex((file) => idOf(file) === id);
  const item = gallery.files[index];
  if (!item) {
    return yield* cannot(
      `${gallery.folder} has no photo ${id}. Use an id from list_photos.`,
    );
  }
  if (!isPhoto(item)) return yield* cannot(`${id} is not a photo.`);
  return { item, index, isShown: index === gallery.selectedIndex };
});

const gone = ({ name }: FileItem) => cannot(`${name} can no longer be read.`);

export const fileOf = (item: FileItem) =>
  Effect.mapError(item.read, () => gone(item));

/** What the edits of a photo are kept under. */
export const keyOf = (item: FileItem) =>
  Effect.mapError(editsKeyOf(item), () => gone(item));

/** The edits of a photo, whether it is on screen or not; `null` without any. */
export const editsOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const key = yield* keyOf(item);
  return yield* editsOfPhoto(registry, key).pipe(
    Effect.mapError(() => cannot("The saved edits could not be read.")),
  );
});

/**
 * The same, with what is no version yet made one, for who says later which
 * version they go on from.
 */
export const versionedEditsOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const edits = yield* editsOf(registry, item);
  if (!edits || isSaved(edits)) return edits;
  return yield* changeEdits(
    yield* keyOf(item),
    (before) => Result.succeed(commit(before, systemStamp)),
    registry,
  ).pipe(Effect.mapError(() => cannot("The edits could not be saved.")));
});

export const isEdited = (edits: PhotoEdits | null) =>
  edits !== null &&
  (edits.versions.length > 1 || edits.forks.length > 1 || !isSaved(edits));
