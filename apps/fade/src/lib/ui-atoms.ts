import type { Mixpanel } from "mixpanel-browser";
import type { Place } from "./place";
import type { Theme } from "./settings";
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
import { loadFolder, saveFolder } from "./folder-store";

/** Persisted light/dark preference. */
export const themeAtom = make<Theme | undefined>(undefined);

/** The folder of the last visit, looked up once for each page. */
export const rememberedFolderAtom = keepAlive(make(loadFolder));

/** The folder that was chosen on this page. */
const chosenFolderAtom = keepAlive(make<Place | null>(null));

/** Where the open photos are: the folder chosen here, or the last one if it can be read. */
export const openPlaceAtom = writable(
  (get): Place | null => {
    const chosen = get(chosenFolderAtom);
    if (chosen) return chosen;
    const remembered = get(rememberedFolderAtom);
    return isSuccess(remembered) && remembered.value?.isAllowed
      ? remembered.value.place
      : null;
  },
  (ctx, place: Place) => {
    ctx.set(chosenFolderAtom, place);
    Effect.runFork(saveFolder(place));
  },
);

/** The last folder, when the browser wants to ask before it is read again. */
export const waitingFolderAtom = make((get) => {
  const remembered = get(rememberedFolderAtom);
  return get(openPlaceAtom) === null && isSuccess(remembered)
    ? (remembered.value?.place ?? null)
    : null;
});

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

/** How often edits were saved on this page, for who waits for the next. */
export const editsSavedAtom = keepAlive(make(0));

/** Initialised Mixpanel instance. */
export const mixpanelInstanceAtom = make<Mixpanel | undefined>(undefined);
