import type { Searched, SearchedProps, SearchEntry } from "../../search/search";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { isSearchingAtom } from "../../search/search-atoms";
import { SearchPalette } from "./SearchPalette";

function NothingOwn({ children }: SearchedProps) {
  return children([]);
}

/** The open search, with what is of the app itself first. */
export function SearchWindow({
  hint,
  searched: Own = NothingOwn,
  shared,
  trouble,
}: {
  /** What it can be asked for, when it is more than names. */
  hint: string | undefined;
  searched: Searched | undefined;
  shared: readonly SearchEntry[];
  trouble?: string | undefined;
}) {
  const words = useStudioWords();
  const setOpen = useAtomSet(isSearchingAtom);
  return (
    <Own>
      {(own) => (
        <SearchPalette
          entries={[...own, ...shared]}
          hint={hint ?? words.searchHint}
          trouble={trouble}
          onClose={() => setOpen(false)}
        />
      )}
    </Own>
  );
}
