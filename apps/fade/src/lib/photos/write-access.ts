import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { ProjectPlace } from "../projects/project-place";
import type { FileItem } from "./fs";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { permissionOf } from "../projects/folder-store";
import { isHandle } from "../projects/place";
import { keptOf } from "../projects/projects";

/** Whether the browser lets Fade write in the folders that photos are from. */

/** The folder of the photo, as the browser knows it, or its own storage. */
export const homeOf = (place: ProjectPlace, item: FileItem) => {
  const origin = place.originOf(item.id);
  const kept = origin && keptOf(origin.source);
  return kept === "browser" || isHandle(kept) ? { kept, origin } : null;
};

/** A photo, and the project it is in. */
export interface PhotoInPlace {
  readonly place: ProjectPlace;
  readonly item: FileItem;
}

/** Another one each time that someone allowed a folder. */
export const allowedAtom = keepAlive(make(0));

/** Folders that the person said no to are not asked about again by themselves. */
const refused = new WeakSet<FileSystemDirectoryHandle>();

/** Whether Fade may write there. Only a click may ask. */
export const mayWrite = (
  { place, item }: PhotoInPlace,
  how: "queryPermission" | "requestPermission" = "queryPermission",
): Effect.Effect<boolean> => {
  const kept = homeOf(place, item)?.kept;
  return isHandle(kept)
    ? permissionOf(kept, how, "readwrite")
    : Effect.succeed(kept === "browser");
};

/** Asks one question for each folder. */
export const askToWrite = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  photos: readonly PhotoInPlace[],
  { isAgain }: { readonly isAgain: boolean },
) {
  const byFolder = new Map(
    photos.map((one) => [homeOf(one.place, one.item)?.kept, one] as const),
  );
  for (const [kept, one] of byFolder) {
    if (!isHandle(kept) || (!isAgain && refused.has(kept))) continue;
    const wasAllowed = yield* mayWrite(one);
    if (wasAllowed && !isAgain) continue;
    // Someone may have allowed it in the settings of the browser meanwhile.
    const isAllowed = wasAllowed || (yield* mayWrite(one, "requestPermission"));
    if (isAllowed) {
      refused.delete(kept);
      registry.update(allowedAtom, (count) => count + 1);
    } else refused.add(kept);
  }
});
