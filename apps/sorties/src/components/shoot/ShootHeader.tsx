import type { SortieDetail } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { charactersText } from "../../lib/cast";
import { formatShootDate } from "../../lib/format";
import { parseInvitees } from "../../lib/sortie/sharing";
import { PlaceLink } from "../place/PlaceLink";
import { AddToCalendar } from "../sortie/AddToCalendar";
import { Fact } from "../sortie/Fact";
import { StatusBadge } from "../sortie/StatusBadge";

/** What the shoot is, when, where and of whom. */
export function ShootHeader({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  const lang = useLocale();
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t("kind.shoot")}</StudioKicker>
        <StatusBadge kind="shoot" status={sortie.status} />
      </div>
      <h1 className="studio-title">{sortie.title}</h1>
      <dl className="studio-readout max-w-2xl">
        <Fact label={t("sortie.when")}>
          {sortie.shootingDate
            ? formatShootDate(sortie.shootingDate, lang, "long")
            : t("home.dateTbd")}
        </Fact>
        <Fact label={t("sortie.where")}>
          <PlaceLink sortie={sortie} />
        </Fact>
        <Fact label={t("sortie.character")}>
          {charactersText(sortie.characters) ||
            sortie.characterName ||
            t("detail.characterTbd")}
        </Fact>
      </dl>
      <div className="empty:hidden">
        <AddToCalendar
          invitees={parseInvitees(sortie.invitees)}
          sortie={sortie}
        />
      </div>
    </header>
  );
}
