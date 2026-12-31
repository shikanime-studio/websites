import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { useAppHotkeys, useFormatForDisplay } from "@tanstack/react-hotkeys";

/** Says beside what a button does which keys do the same, as they are now. */
export function useKeyTip() {
  const hotkeys = useAppHotkeys();
  const format = useFormatForDisplay();
  return (id: ShortcutId, words: string): string => {
    const { hotkey } = hotkeys[id];
    return hotkey === null ? words : `${words} (${format(hotkey)})`;
  };
}
