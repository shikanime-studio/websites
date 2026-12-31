import {
  CommandPaletteInput,
  useCommandPaletteContext,
} from "@astryxdesign/core/CommandPalette";
import { useEffect, useEffectEvent, useRef, useState } from "react";

/**
 * Where the search is typed. It looks for the next thing once it has found the
 * last one: looking at every key piles up updates in the palette, until React
 * drops one, and a letter with it.
 */
export function SearchInput({
  hint,
  known,
}: {
  hint: string;
  /** All that can be found now, to look again once there is more of it. */
  known: string;
}) {
  const context = useCommandPaletteContext();
  const [typed, setTyped] = useState("");
  const isTakenRef = useRef(false);
  const searchedRef = useRef(known);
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

  const lookAgain = useEffectEvent(() => {
    context?.setSearch(context.search);
  });
  useEffect(() => {
    if (searchedRef.current === known || context?.isBusy) return;
    searchedRef.current = known;
    lookAgain();
  }, [known, context?.isBusy]);

  return (
    <CommandPaletteInput
      placeholder={hint}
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
