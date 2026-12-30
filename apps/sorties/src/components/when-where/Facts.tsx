import type { PlaceShown } from "../../lib/sortie/sortie";
import type { SharedSortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWords } from "../../i18n/messages";
import { charactersText } from "../../lib/cast";
import { formatDuration, formatShootDate } from "../../lib/format";
import { PlaceLink } from "../place/PlaceLink";
import { Fact } from "../sortie/Fact";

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
    <dl className="studio-readout">
      <Fact label={t("sortie.when")}>
        {startsLocal
          ? formatShootDate(startsLocal, lang, "long")
          : t(windowStartsOn ? "home.lookingForDate" : "home.dateTbd")}
      </Fact>
      {startsLocal?.includes("T") || windowStartsOn ? (
        <Fact label={t("sortie.lasts")}>
          {formatDuration(sortie.durationMinutes, lang)}
        </Fact>
      ) : null}
      <Fact label={t("sortie.where")}>
        <PlaceLink sortie={sortie} />
      </Fact>
      {character ? (
        <Fact label={t("sortie.character")}>{character}</Fact>
      ) : null}
    </dl>
  );
}
