import {
  CommandPaletteInput,
  useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../../i18n/messages";

/**
 * Where the search is typed. It looks for the next thing once it has found the
 * last one: looking at every key piles up updates in the palette, until React
 * drops one, and a letter with it.
 */
export function SearchInput() {
  const t = useWords();
  const context = useCommandPaletteContext();
  const [typed, setTyped] = useState("");
  const isTakenRef = useRef(false);
  const isBehind = context?.isBusy || context?.search !== typed;

  useEffect(() => {
    if (!context || context.isBusy) return;
    if (context.search !== typed) {
      context.setSearch(typed);
      return;
    }
    if (!isTakenRef.current) return;
    isTakenRef.current = false;
    const [first] = context.searchResults;
    if (!first) return;
    context.selectItem(first.id);
    context.onClose();
  }, [context, typed]);

  return (
    <CommandPaletteInput
      placeholder={t("search.hint")}
      value={typed}
      onValueChange={(value) => {
        setTyped(value);
        isTakenRef.current = false;
      }}
      onKeyDown={(event) => {
        // What is on screen is not yet what was asked for.
        if (event.key !== "Enter" || !isBehind) return;
        event.preventDefault();
        isTakenRef.current = true;
      }}
    />
  );
}
