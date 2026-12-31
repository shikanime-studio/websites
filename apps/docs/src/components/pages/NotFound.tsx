import { PageId, StudioKicker } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { docsSite } from "../../lib/site";

/** What stands at an address that has no page. */
export function NotFound() {
  return (
    <main id={PageId} className="studio-frame__page lost">
      <title>{`Page not found | ${docsSite.name}`}</title>
      <meta content={docsSite.description} name="description" />
      <div className="studio-shell lost__words">
        <StudioKicker index="404">Page not found</StudioKicker>
        <h1 className="studio-title">There is no page here.</h1>
        <p className="studio-lede">
          It may have moved, or the address has a typo.
        </p>
        <RouterLink className="studio-key studio-key--signal" href="/">
          Go to the start
        </RouterLink>
      </div>
    </main>
  );
}
