import type { StudioHeaderLink, StudioHome } from "@shikanime-studio/design";
import type { Searched, SearchedProps } from "../../search/search";
import { useAtom } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { isSearchingAtom } from "../../search/search-atoms";
import { useSharedEntries } from "../../search/use-shared-entries";
import { Spotlight } from "../pointing/Spotlight";
import { SearchPalette } from "./SearchPalette";

function NothingOwn({ children }: SearchedProps) {
  return children([]);
}

export interface AppSearchProps {
  /** The name of the app. */
  app: string;
  home: StudioHome;
  /** The pages in its header, after the first. */
  pages: readonly StudioHeaderLink[];
  /** The page of its settings, with its search. */
  settings: string;
  searched: Searched | undefined;
  hint: string | undefined;
}

/**
 * The search of every app: what the app has, its pages and settings, and the
 * other apps. It shows on the page where each is.
 */
export function AppSearch(props: AppSearchProps) {
  const [isOpen, setOpen] = useAtom(isSearchingAtom);
  return (
    <>
      <Spotlight />
      {isOpen && <OpenSearch {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function OpenSearch({
  hint,
  onClose,
  searched: Own = NothingOwn,
  ...app
}: AppSearchProps & { onClose: () => void }) {
  const words = useStudioWords();
  const shared = useSharedEntries(app);
  return (
    <Own>
      {(own) => (
        <SearchPalette
          entries={[...own, ...shared]}
          hint={hint ?? words.searchHint}
          onClose={onClose}
        />
      )}
    </Own>
  );
}
