import type {
  AppHotkey,
  Hotkey,
  RecordedKeyPresses,
} from "@tanstack/react-hotkeys";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import {
  isCustomHotkey,
  useAppHotkeys,
  useCustomHotkeys,
  useHotkeyRecorder,
} from "@tanstack/react-hotkeys";
import { useState } from "react";
import { isShortcutId } from "../../lib/shortcuts/shortcuts";

/** Keys that were asked for, and what they do already. */
interface Taken {
  readonly hotkey: Hotkey;
  readonly recordedWith: RecordedKeyPresses | undefined;
  readonly by: readonly ShortcutId[];
}

type Trouble =
  | { readonly _tag: "none" }
  /** Keys that no shortcut can have. It still waits for others. */
  | { readonly _tag: "refused" }
  | ({ readonly _tag: "taken" } & Taken);

const NoTrouble: Trouble = { _tag: "none" };

const idsOf = (hotkeys: readonly AppHotkey[]): readonly ShortcutId[] =>
  hotkeys.map(({ id }) => id).filter(isShortcutId);

/** Changing one shortcut. No keys ever do two things. */
export function useShortcut(id: ShortcutId) {
  const shortcut = useAppHotkeys()[id];
  const { findConflicts, setCustomHotkey } = useCustomHotkeys();
  const [trouble, setTrouble] = useState<Trouble>(NoTrouble);

  const ask = (hotkey: Hotkey, recordedWith?: RecordedKeyPresses) => {
    const by = idsOf(findConflicts(id, hotkey, recordedWith));
    if (by.length > 0) {
      setTrouble({ _tag: "taken", hotkey, recordedWith, by });
      return;
    }
    setTrouble(NoTrouble);
    setCustomHotkey(id, hotkey, recordedWith);
  };
  const remove = () => {
    setTrouble(NoTrouble);
    setCustomHotkey(id, null);
  };
  const recorder = useHotkeyRecorder({
    onRecord: ask,
    onClear: remove,
    onCancel: () => setTrouble(NoTrouble),
    onReject: () => setTrouble({ _tag: "refused" }),
  });

  return {
    hotkey: shortcut.hotkey,
    isChanged: isCustomHotkey(shortcut),
    isRecording: recorder.isRecording,
    trouble,
    record: () => {
      setTrouble(NoTrouble);
      recorder.startRecording();
    },
    ask,
    remove,
    /** Back to Fade's own keys, unless something else has them by now. */
    reset: () => ask(shortcut.defaultHotkey),
    /** Takes the keys from what has them. */
    takeOver: () => {
      if (trouble._tag !== "taken") return;
      for (const other of trouble.by) setCustomHotkey(other, null);
      ask(trouble.hotkey, trouble.recordedWith);
    },
    keep: () => setTrouble(NoTrouble),
  };
}
