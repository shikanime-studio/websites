import type { FileItem } from "./photos/fs";
import type { Place } from "./projects/place";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Effect, Schema } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import {
  keepAlive,
  kvs,
  make,
  runtime,
  writable,
} from "effect/reactivity/Atom";
import { Drives } from "./drive/drives";
import { drivesAtom } from "./plugins/plugin-atoms";
import { loadFolder, saveFolder } from "./projects/folder-store";
import { projectIn } from "./workspace/workspaces";

/** Persisted light/dark preference. */

/**
 * The project in the address that the page was loaded with, or what was open
 * last. Looked up once for each page.
 */
export const rememberedFolderAtom = keepAlive(
  make((get) =>
    Effect.provideService(
      loadFolder(projectIn(globalThis.location?.pathname ?? "")),
      Drives,
      get.once(drivesAtom),
    ),
  ),
);

/** What was opened on this page: nothing yet, or `null` once it was closed. */
const chosenFolderAtom = keepAlive(make<Place | null | undefined>(undefined));

/** Where the open photos are: what was opened here, or the last one if it can be read. */
export const openPlaceAtom = writable(
  (get): Place | null => {
    const chosen = get(chosenFolderAtom);
    if (chosen !== undefined) return chosen;
    const remembered = get(rememberedFolderAtom);
    return isSuccess(remembered) && remembered.value?.isAllowed
      ? remembered.value.place
      : null;
  },
  (ctx, place: Place | null) => {
    ctx.set(chosenFolderAtom, place);
    Effect.runFork(saveFolder(place));
  },
);

/** The last folder, when the browser wants to ask before it is read again. */
export const waitingFolderAtom = make((get) => {
  const remembered = get(rememberedFolderAtom);
  return get(chosenFolderAtom) === undefined &&
    get(openPlaceAtom) === null &&
    isSuccess(remembered)
    ? (remembered.value?.place ?? null)
    : null;
});

/** What the editor shows, also while the browser wants to ask about it. */
export const currentPlaceAtom = make(
  (get): Place | null => get(openPlaceAtom) ?? get(waitingFolderAtom),
);

/**
 * The name of the selected photo, or null for the first. A name still finds
 * it after a refresh, when files may have come or gone.
 */
export const selectedNameAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-photo",
    schema: Schema.NullOr(Schema.String),
    defaultValue: () => null,
  }),
);

/** Photos of one place that were chosen together, by name. */
export type Chosen = ReadonlyMap<string, FileItem>;

const noneChosen: Chosen = new Map();

const chosenInAtom = keepAlive(
  make<{ readonly vfs: Place["vfs"]; readonly items: Chosen } | null>(null),
);

/**
 * The photos chosen together, or none when it is only the one on screen, which
 * is always among them. Going to another photo or place leaves them.
 */
export const chosenAtom = writable(
  (get): Chosen => {
    const chosen = get(chosenInAtom);
    const name = get(selectedNameAtom);
    return chosen !== null &&
      chosen.items.size > 1 &&
      chosen.vfs === get(openPlaceAtom)?.vfs &&
      name !== null &&
      chosen.items.has(name)
      ? chosen.items
      : noneChosen;
  },
  (ctx, items: Chosen) => {
    const place = ctx.get(openPlaceAtom);
    ctx.set(chosenInAtom, place && { vfs: place.vfs, items });
  },
);

/** How often edits were saved on this page, for who waits for the next. */
export const editsSavedAtom = keepAlive(make(0));
