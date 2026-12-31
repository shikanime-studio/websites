import type { PlaceShown } from "../../lib/sortie/sortie";
import type { SharedSortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { formatDuration, formatSortieDate } from "../../lib/format";
import { PlaceLink } from "../place/PlaceLink";

export type FactsShown = PlaceShown &
  Pick<SharedSortie, "durationMinutes" | "startsLocal"> & {
    readonly windowStartsOn?: string | null;
  };

/** When the sortie is, how long, and where. */
export function Facts({ sortie }: { sortie: FactsShown }) {
  const t = useWords();
  const lang = useLocale();
  const { startsLocal, windowStartsOn } = sortie;
  return (
    <StudioFacts>
      <StudioFact label={t("sortie.when")}>
        {startsLocal
          ? formatSortieDate(startsLocal, lang, "long")
          : t(windowStartsOn ? "home.lookingForDate" : "home.dateTbd")}
      </StudioFact>
      {startsLocal?.includes("T") || windowStartsOn ? (
        <StudioFact label={t("sortie.lasts")}>
          {formatDuration(sortie.durationMinutes, lang)}
        </StudioFact>
      ) : null}
      <StudioFact label={t("sortie.where")}>
        <PlaceLink sortie={sortie} />
      </StudioFact>
    </StudioFacts>
  );
}
