import type { ReactNode } from "react";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useKeyLabels } from "../../hooks/shortcuts/useKeyLabels";
import {
  changedShortcutsAtom,
  shortcutsAtom,
} from "../../lib/shortcuts/keymap-atoms";

/** The shortcuts of the pages inside, as they are in this browser. */
export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [changed, change] = useAtom(changedShortcutsAtom);
  const keyLabels = useKeyLabels();
  return (
    <HotkeysProvider
      appHotkeys={useAtomValue(shortcutsAtom)}
      customHotkeys={changed}
      onCustomHotkeysChange={change}
      defaultOptions={{
        // An arrow that moved a slider must not also change photo.
        hotkey: { ignoreDefaultPrevented: true },
        formatForDisplay: { keyLabels },
      }}
    >
      {children}
    </HotkeysProvider>
  );
}
