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
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <ConventionFacts convention={convention} />
            <PlanSortie convention={convention} />
            <Booths booths={convention.booths} />
          </div>
          {/* They come after the page, so they stand beside or below the rest. */}
          <YourSorties slug={convention.slug} />
        </div>
        <BoothMerch merch={convention.merch} />
      </PageShell>
    </>
  );
}
