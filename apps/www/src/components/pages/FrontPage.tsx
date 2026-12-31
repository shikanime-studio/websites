import { PageId } from "@shikanime-studio/design";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { useSmoothScroll } from "../../hooks/useSmoothScroll";
import { studio } from "../../lib/addresses";
import { SiteHeader } from "../navigation/SiteHeader";
import { ContactSection } from "../sections/ContactSection";
import { EcosystemSection } from "../sections/EcosystemSection";
import { ManifestoSection } from "../sections/ManifestoSection";
import { MissionSection } from "../sections/MissionSection";

/** The page that says what the studio is and makes, section by section. */
export function FrontPage() {
  const language = usePageLanguage(studio);
  useSmoothScroll();
  return (
    <>
      <SiteHeader language={language} />
      <main id={PageId}>
        <ManifestoSection />
        <MissionSection />
        <EcosystemSection />
        <ContactSection language={language} />
      </main>
    </>
  );
}
