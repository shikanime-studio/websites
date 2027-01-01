import type {
  CustomHotkeys,
  Hotkey,
  HotkeyChord,
  HotkeyPlatform,
} from "@tanstack/react-hotkeys";
import type { Keys, ShortcutId } from "./shortcuts";
import {
  findAppHotkeyConflicts,
  validateHotkey,
} from "@tanstack/react-hotkeys";
import { Record as Records, Schema } from "effect";
import { OwnKeys, ShortcutIds } from "./shortcuts";

/**
 * The keys of other apps, each a module and a file in `keymaps`. A file holds
 * only what has other keys there than in Fade, and where that is written.
 */

/** Keys that are pressed at once. None of these is a row of them. */
const isChord = (value: unknown): value is HotkeyChord =>
  typeof value === "string" && validateHotkey(value).valid;

const KeymapFile = Schema.Struct({
  /** The app whose keys these are, called the same in every language. */
  name: Schema.NonEmptyString,
  sources: Schema.NonEmptyArray(Schema.String),
  keys: Schema.Record(
    Schema.Literals(ShortcutIds),
    Schema.optionalKey(Schema.declare(isChord)),
  ),
});

export interface Keymap extends Schema.Schema.Type<typeof KeymapFile> {
  /** What the settings remember, so its file keeps its name. */
  readonly id: string;
}

const readKeymap = Schema.decodeUnknownSync(KeymapFile, {
  onExcessProperty: "error",
});
const FileName = /([^/]+)\.json$/;

/** All there are, by their names. A test fails for a file that is wrong. */
export const keymaps: readonly Keymap[] = Object.entries(
  import.meta.glob("./keymaps/*.json", { eager: true, import: "default" }),
)
  .map(([path, file]) => ({
    ...{ id: `keymap.${FileName.exec(path)?.[1]}`, ...readKeymap(file) },
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export const findKeymap = (id: string | undefined): Keymap | undefined =>
  keymaps.find((keymap) => keymap.id === id);

/** Whether one press would do both. */
const doMeet = (
  one: Hotkey | null,
  other: Hotkey | null,
  platforms: readonly HotkeyPlatform[] | undefined,
): boolean =>
  findAppHotkeyConflicts(
    { one: { hotkey: one }, other: { hotkey: other } },
    platforms && { platforms: [...platforms] },
  ).length > 0;

interface KeysOptions {
  /** What someone changed by hand, which no keymap takes away. */
  readonly changed?: CustomHotkeys;
  /** The computers on which no keys may meet. All of them, if left out. */
  readonly platforms?: readonly HotkeyPlatform[];
}

/**
 * The keys with a keymap on. Where the other app has none, Fade's own stay. Of
 * two that want the same, what was changed by hand comes first, then the keymap,
 * and then Fade: the last one is left without keys.
 */
export function keysWith(
  keymap: Keymap | undefined,
  { changed = {}, platforms }: KeysOptions = {},
): Keys {
  const changedKeys = Object.values(changed).map((hotkey) => hotkey ?? null);
  const isFree = (hotkey: Hotkey | null, taken: readonly (Hotkey | null)[]) =>
    !taken.some((other) => doMeet(hotkey, other, platforms));
  const ofKeymap = (id: ShortcutId) => keymap?.keys[id] ?? null;
  const fromKeymap = ShortcutIds.filter(
    (id) =>
      ofKeymap(id) !== null &&
      changed[id] === undefined &&
      isFree(ofKeymap(id), changedKeys),
  );
  const taken = [...changedKeys, ...fromKeymap.map(ofKeymap)];
  return Records.map(OwnKeys, (own: HotkeyChord, id): HotkeyChord | null => {
    const wanted = ofKeymap(id) ?? own;
    // What was changed has these only to go back to.
    const isItsOwn = changed[id] !== undefined || fromKeymap.includes(id);
    return isItsOwn || isFree(wanted, taken) ? wanted : null;
  });
}

/** What a keymap changes about Fade's own keys, in the order of the settings. */
export const changedBy = (
  keymap: Keymap,
): readonly {
  readonly id: ShortcutId;
  readonly hotkey: HotkeyChord | null;
}[] => {
  const keys = keysWith(keymap);
  return ShortcutIds.filter((id) => keys[id] !== OwnKeys[id]).map((id) => ({
    ...{ id, hotkey: keys[id] },
  }));
};
