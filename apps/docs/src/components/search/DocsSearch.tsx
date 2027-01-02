import { useAtomValue } from "@effect/atom-react";
import { SiteSearch } from "@shikanime-studio/foundation/search/site";
import { isFailure } from "effect/reactivity/AsyncResult";
import { textsAtom } from "../../lib/search/texts-atoms";
import { SearchedPages } from "./SearchedPages";

/** The search of the site, which loads once someone opens it. */
export default function DocsSearch() {
  const isTextMissing = isFailure(useAtomValue(textsAtom));
  return (
    <SiteSearch
      app="Docs"
      hint="A page, or any words of one"
      isTextMissing={isTextMissing}
      searched={SearchedPages}
    />
  );
}
