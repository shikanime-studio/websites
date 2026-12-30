import type { Markdown } from "@shikanime-studio/markdown";
import type { DocsPage } from "../../lib/pages";
import { use } from "react";
import { pagesBelow } from "../../lib/navigation";
import { docsPages } from "../../lib/pages";
import { loadPageText, pageTextNow } from "../../lib/text/page-texts";
import { PageFoot } from "../navigation/PageFoot";
import { PageList } from "../navigation/PageList";
import { PagePath } from "../navigation/PagePath";
import { PartList } from "../navigation/PartList";
import { LibraryReference } from "../reference/LibraryReference";
import { PageProse } from "../reference/PageProse";

const reference: Markdown.Heading = {
  depth: 2,
  id: "reference",
  text: "Reference",
};

/** A page, between the pages of its section and its own parts. */
export function DocsArticle({ page }: { page: DocsPage }) {
  // The page that opens first was written before, and its text comes later: it
  // stands as it is until then.
  const text = pageTextNow(page.file) ?? use(loadPageText(page.file));
  const [section = page.path] = page.path.split("/");
  const parts = [
    ...text.headings.filter(({ depth }) => depth === 2 || depth === 3),
    ...(text.reference ? [reference] : []),
  ];
  return (
    <>
      <PagePath hasParts={parts.length > 0} path={page.path} />
      <div className="studio-shell docs">
        <nav
          aria-label="Pages of this section"
          className="docs__side docs__pages"
          id="pages"
          popover="auto"
        >
          <PageList
            current={page.path}
            list={[
              ...docsPages.filter(({ path }) => path === section),
              ...pagesBelow(docsPages, section),
            ]}
            pages={docsPages}
          />
        </nav>
        <main className="docs__page">
          <PageProse parts={text.parts}>
            {text.reference ? (
              <LibraryReference entries={text.reference} />
            ) : null}
          </PageProse>
          <PageFoot page={page} />
        </main>
        {parts.length > 0 ? <PartList parts={parts} /> : null}
      </div>
    </>
  );
}
