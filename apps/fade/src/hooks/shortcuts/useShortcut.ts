import type {
  AppHotkey,
  Hotkey,
  RecordedKeyPresses,
} from "@tanstack/react-hotkeys";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { useAtom } from "@effect/atom-react";
import {
  isCustomHotkey,
  useAppHotkeys,
  useCustomHotkeys,
  useHotkeyRecorder,
} from "@tanstack/react-hotkeys";
import { Data } from "effect";
import { make } from "effect/reactivity/Atom";
import { useState } from "react";
import { isShortcutId } from "../../lib/shortcuts/shortcuts";

/** Keys that were asked for, and what they do already. */
interface Taken {
  readonly hotkey: Hotkey;
  readonly recordedWith: RecordedKeyPresses | undefined;
  readonly by: readonly ShortcutId[];
}

/** What keeps someone from the keys that they pressed. */
type Trouble = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  None: {};
  /** Keys that no shortcut can have. It still waits for others. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Refused: {};
  Taken: Taken;
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Trouble = Data.taggedEnum<Trouble>();

const NoTrouble = Trouble.None();
const troubleAtom = () => make<Trouble>(NoTrouble);

const idsOf = (hotkeys: readonly AppHotkey[]): readonly ShortcutId[] =>
  hotkeys.map(({ id }) => id).filter(isShortcutId);

/** Changing one shortcut. No keys ever do two things. */
export function useShortcut(id: ShortcutId) {
  const shortcut = useAppHotkeys()[id];
  const { findConflicts, setCustomHotkey } = useCustomHotkeys();
  const [ownAtom] = useState(troubleAtom);
  const [trouble, setTrouble] = useAtom(ownAtom);

  const remove = () => {
    setTrouble(NoTrouble);
    setCustomHotkey(id, null);
  };
  const ask = (hotkey: Hotkey | null, recordedWith?: RecordedKeyPresses) => {
    if (hotkey === null) return remove();
    const by = idsOf(findConflicts(id, hotkey, recordedWith));
    if (by.length > 0) {
      setTrouble(Trouble.Taken({ hotkey, recordedWith, by }));
      return;
    }
    setTrouble(NoTrouble);
    setCustomHotkey(id, hotkey, recordedWith);
  };
  const recorder = useHotkeyRecorder({
    onRecord: ask,
    onClear: remove,
    onCancel: () => setTrouble(NoTrouble),
    onReject: () => setTrouble(Trouble.Refused()),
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
    /** Back to the keys of the keymap, unless something else has them by now. */
    reset: () => ask(shortcut.defaultHotkey),
    /** Takes the keys from what has them. */
    takeOver: () => {
      if (!Trouble.$is("Taken")(trouble)) return;
      for (const other of trouble.by) setCustomHotkey(other, null);
      ask(trouble.hotkey, trouble.recordedWith);
    },
    keep: () => setTrouble(NoTrouble),
  };
}
