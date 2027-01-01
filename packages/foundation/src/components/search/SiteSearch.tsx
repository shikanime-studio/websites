import type { Searched } from "../../search/search";
import { useStudioWords } from "@shikanime-studio/design/i18n";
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
  /** Whether the texts of what it has didn't come, so that it says so. */
  isTextMissing?: boolean;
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

function OpenSearch({
  app,
  hint,
  isTextMissing = false,
  searched,
}: SiteSearchProps) {
  const words = useStudioWords();
  const shared = [...useThemeEntries(), ...useAppEntries(app)];
  return (
    <SearchWindow
      hint={hint}
      searched={searched}
      shared={shared}
      trouble={isTextMissing ? words.searchTitlesOnly : undefined}
    />
  );
}
