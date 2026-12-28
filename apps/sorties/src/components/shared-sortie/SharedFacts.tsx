import type { SharedSortie } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWords } from "../../i18n/messages";
import { charactersText } from "../../lib/cast";
import { formatDuration, formatShootDate } from "../../lib/format";
import { PlaceLink } from "../place/PlaceLink";
import { Fact } from "../sortie/Fact";

/** When the sortie is, how long, where, and of whom. */
export function SharedFacts({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  const lang = useLocale();
  const { shootingDate, windowStart } = sortie;
  const character = charactersText(sortie.characters) || sortie.characterName;
  return (
    <dl className="studio-readout max-w-2xl">
      <Fact label={t("sortie.when")}>
        {shootingDate
          ? formatShootDate(shootingDate, lang, "long")
          : t(windowStart ? "home.lookingForDate" : "home.dateTbd")}
      </Fact>
      {shootingDate?.includes("T") || windowStart ? (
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
