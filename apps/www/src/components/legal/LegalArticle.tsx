import type { OpenLegalPage } from "@shikanime-studio/foundation/legal";
import { PageId } from "@shikanime-studio/design";
import { legalPath } from "@shikanime-studio/design/legal";
import { LegalReading } from "@shikanime-studio/foundation/legal/reading";
import { SiteHeader } from "../navigation/SiteHeader";

/** One of the legal pages, at the address that search engines show. */
export function LegalArticle(open: OpenLegalPage) {
  const { language } = open;
  return (
    <>
      <SiteHeader language={language} />
      <main id={PageId} className="studio-frame__page">
        <LegalReading {...open} pathOf={(page) => legalPath(page, language)} />
      </main>
    </>
  );
}
