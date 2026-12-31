import { SiteSearch } from "@shikanime-studio/foundation/search/site";
import { SearchedPages } from "./SearchedPages";

/** The search of the site, which loads once someone opens it. */
export default function DocsSearch() {
  return (
    <SiteSearch
      app="Docs"
      hint="A page, or a part of one"
      searched={SearchedPages}
    />
  );
}
