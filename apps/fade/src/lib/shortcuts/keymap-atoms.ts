import { detectPlatform } from "@tanstack/react-hotkeys";
import { make, writable } from "effect/reactivity/Atom";
import { settingActionAtom, settingsAtom } from "../settings";
import { findKeymap, keymaps, keysWith } from "./keymaps";
import { readShortcuts, saveShortcuts } from "./saved-shortcuts";
import { shortcutsWith } from "./shortcuts";

/** Whose keys Fade has now. Without a keymap they are its own. */

/** The keymap that is on. There is never more than one. */
export const keymapAtom = writable(
  (get) => findKeymap(get(settingsAtom).keymap),
  (ctx, value: string | undefined) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "keymap", value }),
);

/** The modules of the keymaps that are not on. */
export const keymapsOffAtom = make((get): readonly string[] => {
  const on = get(keymapAtom)?.id;
  return keymaps.map(({ id }) => id).filter((id) => id !== on);
});

const savedAtom = make(readShortcuts());

/** What was changed by hand, kept in this browser. */
export const changedShortcutsAtom = writable(
  (get) => get(savedAtom),
  (ctx, changed: ReturnType<typeof readShortcuts>) => {
    saveShortcuts(changed);
    ctx.set(savedAtom, changed);
  },
);

/** Every shortcut, with its keys before those that were changed by hand. */
export const shortcutsAtom = make((get) =>
  shortcutsWith(
    keysWith(get(keymapAtom), {
      changed: get(changedShortcutsAtom),
      platforms: [detectPlatform()],
    }),
  ),
);
