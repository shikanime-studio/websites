import type { StudioHeaderLink, StudioHome } from "@shikanime-studio/design";
import type { Searched } from "../../search/search";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useIsGuideMissing } from "../../search/use-guide-entries";
import { useSharedEntries } from "../../search/use-shared-entries";
import { SearchWindow } from "./SearchWindow";
import { WhileSearching } from "./WhileSearching";

export interface AppSearchProps {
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
  return (
    <WhileSearching>
      <OpenSearch {...props} />
    </WhileSearching>
  );
}

function OpenSearch({ hint, searched, ...app }: AppSearchProps) {
  const shared = useSharedEntries(app);
  const words = useStudioWords();
  const isGuideMissing = useIsGuideMissing();
  return (
    <SearchWindow
      hint={hint}
      searched={searched}
      shared={shared}
      trouble={isGuideMissing ? words.searchTitlesOnly : undefined}
    />
  );
}
