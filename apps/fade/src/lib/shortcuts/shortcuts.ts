import type { HotkeyChord } from "@tanstack/react-hotkeys";
import type { MessageKey } from "../../i18n/messages";
import { defineAppHotkeys } from "@tanstack/react-hotkeys";
import { Record as Records } from "effect";

/**
 * What can be done by keys, and Fade's own keys for it. `Mod` is Command on a
 * Mac, and Control elsewhere. What is changed is stored under these names, so
 * they stay as they are.
 */
export const OwnKeys = {
  navigateNext: "ArrowRight",
  navigatePrevious: "ArrowLeft",
  selectFirst: "Home",
  selectLast: "End",
  zoomIn: "+",
  zoomOut: "-",
  toggleZoom: "Z",
  takeTool: "V",
  takeHand: "H",
  takePull: "T",
  holdHand: "Space",
  toggleMask: "O",
  toggleMarks: "Shift+O",
  renameStep: "F2",
  stars1: "1",
  stars2: "2",
  stars3: "3",
  stars4: "4",
  stars5: "5",
  stars0: "0",
  pick: "P",
  reject: "X",
  unmark: "U",
  search: "Mod+K",
  nextLayout: "Alt+L",
  chooseAll: "Mod+A",
  undo: "Mod+Z",
  redo: "Mod+Shift+Z",
  copyEdits: "Mod+Shift+C",
  pasteEdits: "Mod+Shift+V",
} as const satisfies Readonly<Record<string, HotkeyChord>>;

export type ShortcutId = keyof typeof OwnKeys;

/** What each shortcut has for keys, or null for none. */
export type Keys = Readonly<Record<ShortcutId, HotkeyChord | null>>;

/** The shortcuts with these keys, for whoever listens to them. */
export const shortcutsWith = (keys: Keys) =>
  defineAppHotkeys(Records.map(keys, (hotkey) => ({ hotkey })));

export const shortcuts = shortcutsWith(OwnKeys);

declare module "@tanstack/react-hotkeys" {
  interface Register {
    appHotkeys: typeof shortcuts;
  }
}

export const isShortcutId = (id: string): id is ShortcutId =>
  Object.hasOwn(shortcuts, id);

/** What each does, in the order of the settings. */
export const ShortcutNames: Readonly<Record<ShortcutId, MessageKey>> = {
  navigateNext: "photos.next",
  navigatePrevious: "photos.previous",
  selectFirst: "shortcut.first",
  selectLast: "shortcut.last",
  zoomIn: "zoom.in",
  zoomOut: "zoom.out",
  toggleZoom: "shortcut.toggleZoom",
  takeTool: "shortcut.takeTool",
  takeHand: "shortcut.takeHand",
  takePull: "pull",
  holdHand: "shortcut.holdHand",
  toggleMask: "step.showMask",
  toggleMarks: "step.showMarks",
  renameStep: "shortcut.renameStep",
  stars1: "shortcut.stars1",
  stars2: "shortcut.stars2",
  stars3: "shortcut.stars3",
  stars4: "shortcut.stars4",
  stars5: "shortcut.stars5",
  stars0: "shortcut.stars0",
  pick: "rating.pick",
  reject: "rating.reject",
  unmark: "shortcut.unmark",
  search: "shortcut.search",
  nextLayout: "shortcut.nextLayout",
  chooseAll: "chosen.all",
  undo: "undo",
  redo: "redo",
  copyEdits: "copy",
  pasteEdits: "copy.pasteEdits",
};

export const ShortcutIds: readonly ShortcutId[] =
  Object.keys(ShortcutNames).filter(isShortcutId);

/** What someone is at when they press them, in the order of the settings. */
export const ShortcutKinds = ["move", "rate", "edit"] as const;
export type ShortcutKind = (typeof ShortcutKinds)[number];

const kinds: Readonly<Record<ShortcutId, ShortcutKind>> = {
  navigateNext: "move",
  navigatePrevious: "move",
  selectFirst: "move",
  selectLast: "move",
  zoomIn: "move",
  zoomOut: "move",
  toggleZoom: "move",
  takeTool: "move",
  takeHand: "move",
  takePull: "edit",
  holdHand: "move",
  search: "move",
  nextLayout: "move",
  stars1: "rate",
  stars2: "rate",
  stars3: "rate",
  stars4: "rate",
  stars5: "rate",
  stars0: "rate",
  pick: "rate",
  reject: "rate",
  unmark: "rate",
  chooseAll: "rate",
  toggleMask: "edit",
  toggleMarks: "edit",
  renameStep: "edit",
  undo: "edit",
  redo: "edit",
  copyEdits: "edit",
  pasteEdits: "edit",
};

/** Those of one kind, in their order. */
export const shortcutsOf = (kind: ShortcutKind): readonly ShortcutId[] =>
  ShortcutIds.filter((id) => kinds[id] === kind);
