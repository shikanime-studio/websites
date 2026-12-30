import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { BoothMerch } from "./BoothMerch";
import { Booths } from "./Booths";
import { ConventionFacts } from "./ConventionFacts";
import { PlanSortie } from "./PlanSortie";
import { YourSorties } from "./YourSorties";

/** One convention: when, where, who has a booth and what they sell. */
export function ConventionPage({ convention }: { convention: ConventionType }) {
  const t = useWords();
  return (
    <>
      <StudioPath
        current={convention.name}
        levels={[{ href: "/explore", label: t("nav.explore") }]}
      />
      <PageShell>
        <StudioPageHeader
          kicker={t("convention.kicker")}
          lede={convention.description}
          title={convention.name}
        />
        <ConventionFacts convention={convention} />
        <PlanSortie convention={convention} />
        <YourSorties slug={convention.slug} />
        <Booths booths={convention.booths} />
        <BoothMerch merch={convention.merch} />
      </PageShell>
    </>
  );
}
