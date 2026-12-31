import type { StudioSearch } from "@shikanime-studio/design";
import type { AppHotkeyBinding } from "@tanstack/react-hotkeys";
import { useAtom } from "@effect/atom-react";
import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import { isSearchingAtom } from "./search-atoms";

/** The keys of the search, in every app. `Mod` is Command on a Mac. */
export type SearchHotkey = AppHotkeyBinding | null;

/** Opens the search, and closes it, by its keys and from the header. */
export function useOpenSearch(hotkey: SearchHotkey = "Mod+K"): StudioSearch {
  const [isOpen, setOpen] = useAtom(isSearchingAtom);
  const format = useFormatForDisplay();
  useHotkey(hotkey, () => setOpen(!isOpen), { requireReset: true });
  return {
    onOpen: () => setOpen(true),
    keys: hotkey ? format(hotkey) : undefined,
  };
}
