import type { PlaceShown } from "../../lib/sortie/sortie";
import type { SharedSortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { charactersText } from "../../lib/cast";
import { formatDuration, formatShootDate } from "../../lib/format";
import { PlaceLink } from "../place/PlaceLink";

export type FactsShown = PlaceShown &
  Pick<
    SharedSortie,
    "characterNames" | "characters" | "durationMinutes" | "startsLocal"
  > & { readonly windowStartsOn?: string | null };

/** When the sortie is, how long, where, and of whom. */
export function Facts({ sortie }: { sortie: FactsShown }) {
  const t = useWords();
  const lang = useLocale();
  const { startsLocal, windowStartsOn } = sortie;
  const character = charactersText(sortie.characters) || sortie.characterNames;
  return (
    <StudioFacts>
      <StudioFact label={t("sortie.when")}>
        {startsLocal
          ? formatShootDate(startsLocal, lang, "long")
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
      {character ? (
        <StudioFact label={t("sortie.character")}>{character}</StudioFact>
      ) : null}
    </StudioFacts>
  );
}
