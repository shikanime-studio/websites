import type { ComponentProps } from "react";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { legalAddress } from "@shikanime-studio/design/legal";
import { useWords } from "../../i18n/messages";
import { BrowseCategories } from "./BrowseCategories";
import { ForArtists } from "./ForArtists";
import { GoExplore } from "./GoExplore";
import { HomeHero } from "./HomeHero";
import { HowItWorks } from "./HowItWorks";

/** The first page, which says what Reiya is for. */
export function HomePage(props: ComponentProps<typeof BrowseCategories>) {
  const t = useWords();
  const language = useLanguage();
  return (
    <div>
      <HomeHero />
      <div className="studio-shell flex flex-col gap-16 py-12 sm:gap-20 sm:py-16">
        <BrowseCategories {...props} />
        <HowItWorks />
        <ForArtists />
        <GoExplore />
        <StudioLeavingLink
          className="text-secondary hover:text-primary flex min-h-10 w-fit items-center text-sm underline"
          href={legalAddress("privacy", language)}
        >
          {t("user.privacy")}
        </StudioLeavingLink>
      </div>
    </div>
  );
}
