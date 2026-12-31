import type { ReadingPart } from "@shikanime-studio/design";
import type { DocsPage } from "../../lib/pages";
import {
  PageId,
  StudioLeavingLink,
  StudioReading,
} from "@shikanime-studio/design";
import { use } from "react";
import { addressOf } from "../../lib/addresses";
import { around, sectionPages } from "../../lib/reading";
import { loadPageText, pageTextNow } from "../../lib/text/page-texts";
import { LibraryReference } from "../reference/LibraryReference";
import { PageProse } from "../reference/PageProse";

const source = "https://github.com/shikanime-studio/websites/edit/main/";
const reference: ReadingPart = { depth: 2, id: "reference", text: "Reference" };

/** A page, between the pages of its section and its own parts. */
export function DocsArticle({ page: { file, path } }: { page: DocsPage }) {
  // The page that opens first was written before, and its text comes later: it
  // stands as it is until then.
  const text = pageTextNow(file) ?? use(loadPageText(file));
  return (
    <StudioReading
      {...around(path)}
      current={addressOf(path)}
      groups={sectionPages(path)}
      label="Pages of this section"
      parts={[...text.headings, ...(text.reference ? [reference] : [])]}
    >
      <main id={PageId}>
        <PageProse parts={text.parts}>
          {text.reference ? (
            <LibraryReference entries={text.reference} />
          ) : null}
        </PageProse>
        <StudioLeavingLink className="docs__edit" href={`${source}${file}`}>
          Edit this page
        </StudioLeavingLink>
      </main>
    </StudioReading>
  );
}
