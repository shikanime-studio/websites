import type { Mixpanel } from "mixpanel-browser";
import type { Theme } from "./settings";
import { make } from "effect/reactivity/Atom";

/** Persisted light/dark preference. */
export const themeAtom = make<Theme | undefined>(undefined);
/** The chosen directory handle. */
export const directoryHandleAtom = make<FileSystemDirectoryHandle | null>(null);
/** Index of the selected file in the gallery. */
export const selectedIndexAtom = make(0);
/** Initialised Mixpanel instance. */
export const mixpanelInstanceAtom = make<Mixpanel | undefined>(undefined);
