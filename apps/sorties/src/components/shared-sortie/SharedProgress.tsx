import type { SharedSortie } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { progressStages, shootingInstant } from "../../lib/sortie/sharing";
import { Track } from "../sortie/Track";

/** How far a shoot is, as far as whoever has the link may know. */
export function SharedProgress({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  const stages = progressStages({
    status: sortie.status,
    shootingDate: sortie.shootingDate,
    shootingInstant: sortie.shootingDate
      ? shootingInstant(sortie.shootingDate, sortie.timezone)
      : null,
    photoCount: sortie.photos.length,
  });
  return (
    <Track
      label={t("detail.progress")}
      steps={stages.map((stage) => ({
        ...stage,
        label: t(`stage.${stage.key}`),
      }))}
    />
  );
}
