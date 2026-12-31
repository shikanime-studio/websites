import type { MessageKey } from "../../i18n/messages";
import { defineAppHotkeys } from "@tanstack/react-hotkeys";

/**
 * What can be done by keys, and the keys before anyone changes them. `Mod` is
 * Command on a Mac, and Control elsewhere. What is changed is stored under
 * these names, so they stay as they are.
 */
export const shortcuts = defineAppHotkeys({
  navigateNext: { hotkey: "ArrowRight" },
  navigatePrevious: { hotkey: "ArrowLeft" },
  selectFirst: { hotkey: "Home" },
  selectLast: { hotkey: "End" },
  zoomIn: { hotkey: "+" },
  zoomOut: { hotkey: "-" },
  toggleZoom: { hotkey: "Z" },
  takeTool: { hotkey: "V" },
  takeHand: { hotkey: "H" },
  holdHand: { hotkey: "Space" },
  toggleMask: { hotkey: "O" },
  renameStep: { hotkey: "F2" },
  stars1: { hotkey: "1" },
  stars2: { hotkey: "2" },
  stars3: { hotkey: "3" },
  stars4: { hotkey: "4" },
  stars5: { hotkey: "5" },
  stars0: { hotkey: "0" },
  pick: { hotkey: "P" },
  reject: { hotkey: "X" },
  unmark: { hotkey: "U" },
  search: { hotkey: "Mod+K" },
  chooseAll: { hotkey: "Mod+A" },
  copyEdits: { hotkey: "Mod+Shift+C" },
  pasteEdits: { hotkey: "Mod+Shift+V" },
});

declare module "@tanstack/react-hotkeys" {
  interface Register {
    appHotkeys: typeof shortcuts;
  }
}

export type ShortcutId = keyof typeof shortcuts;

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
  holdHand: "shortcut.holdHand",
  toggleMask: "step.showMask",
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
  chooseAll: "chosen.all",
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
  holdHand: "move",
  search: "move",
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
  renameStep: "edit",
  copyEdits: "edit",
  pasteEdits: "edit",
};

/** Those of one kind, in their order. */
export const shortcutsOf = (kind: ShortcutKind): readonly ShortcutId[] =>
  ShortcutIds.filter((id) => kinds[id] === kind);
