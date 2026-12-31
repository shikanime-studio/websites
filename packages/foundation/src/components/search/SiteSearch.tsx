import type { Searched } from "../../search/search";
import {
  useAppEntries,
  useThemeEntries,
} from "../../search/use-anywhere-entries";
import { SearchWindow } from "./SearchWindow";
import { WhileSearching } from "./WhileSearching";

interface SiteSearchProps {
  /** The name of the site, as in the list of apps. */
  app: string;
  /** What it has to find. */
  searched: Searched;
  hint?: string;
}

/**
 * The search of a site without accounts, guide or settings page: what the site
 * has, the theme and the apps.
 */
export function SiteSearch(props: SiteSearchProps) {
  return (
    <WhileSearching>
      <OpenSearch {...props} />
    </WhileSearching>
  );
}

function OpenSearch({ app, hint, searched }: SiteSearchProps) {
  const shared = [...useThemeEntries(), ...useAppEntries(app)];
  return <SearchWindow hint={hint} searched={searched} shared={shared} />;
}
