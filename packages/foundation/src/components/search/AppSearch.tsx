import type { StudioHeaderLink, StudioHome } from "@shikanime-studio/design";
import type { Searched } from "../../search/search";
import { useSharedEntries } from "../../search/use-shared-entries";
import { SearchWindow } from "./SearchWindow";
import { WhileSearching } from "./WhileSearching";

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
  return (
    <WhileSearching>
      <OpenSearch {...props} />
    </WhileSearching>
  );
}

function OpenSearch({ hint, searched, ...app }: AppSearchProps) {
  const shared = useSharedEntries(app);
  return <SearchWindow hint={hint} searched={searched} shared={shared} />;
}
