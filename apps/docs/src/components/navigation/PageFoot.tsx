import type { DocsPage } from "../../lib/pages";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { addressOf } from "../../lib/addresses";
import { neighborsOf } from "../../lib/navigation";
import { docsPages } from "../../lib/pages";

const source = "https://github.com/shikanime-studio/websites/edit/main/";

/** Where one goes after a page: to change it, or on to the next. */
export function PageFoot({ page: { file, path } }: { page: DocsPage }) {
  const { previous, next } = neighborsOf(docsPages, path);
  return (
    <footer className="docs__foot">
      <StudioLeavingLink className="docs__edit" href={`${source}${file}`}>
        Edit this page
      </StudioLeavingLink>
      <nav aria-label="Previous and next page" className="docs__next">
        {previous ? (
          <RouterLink
            className="studio-cell"
            href={addressOf(previous.path)}
            rel="prev"
          >
            <span className="studio-label">Previous</span>
            {previous.label}
          </RouterLink>
        ) : null}
        {next ? (
          <RouterLink
            className="studio-cell docs__after"
            href={addressOf(next.path)}
            rel="next"
          >
            <span className="studio-label">Next</span>
            {next.label}
          </RouterLink>
        ) : null}
      </nav>
    </footer>
  );
}
