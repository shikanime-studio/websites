import type { CustomHotkeys, Hotkey } from "@tanstack/react-hotkeys";
import { validateHotkey } from "@tanstack/react-hotkeys";
import { Schema } from "effect";
import { persist, readStored } from "../settings";
import { isShortcutId } from "./shortcuts";

/** The shortcuts that were changed, kept in this browser. */

const Key = "fade-keymaps";

const isKeys = Schema.is(
  Schema.Union([Schema.String, Schema.Array(Schema.String)]),
);
const isHotkey = (value: unknown): value is Hotkey =>
  isKeys(value) && validateHotkey(value).valid;

const stored = () => readStored(Key, "command", "key");

/** Each by itself, so that one that can't be read costs no other. */
export const readShortcuts = (): CustomHotkeys =>
  Object.fromEntries(
    Object.entries(stored()).flatMap(([id, keys]) =>
      isShortcutId(id) && (keys === null || isHotkey(keys)) ? [[id, keys]] : [],
    ),
  );

/** All that differ from Fade's own. Those of another Fade stay. */
export function saveShortcuts(changed: CustomHotkeys): void {
  const others = Object.entries(stored()).filter(([id]) => !isShortcutId(id));
  persist(Key, { ...Object.fromEntries(others), ...changed });
}
