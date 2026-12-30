import type { ReactNode } from "react";
import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useState } from "react";
import { useKeyLabels } from "../../hooks/shortcuts/useKeyLabels";
import {
  readShortcuts,
  saveShortcuts,
} from "../../lib/shortcuts/saved-shortcuts";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** The shortcuts of the pages inside, as they were changed in this browser. */
export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [saved] = useState(readShortcuts);
  const keyLabels = useKeyLabels();
  return (
    <HotkeysProvider
      appHotkeys={shortcuts}
      customHotkeys={saved}
      onCustomHotkeysChange={saveShortcuts}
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
