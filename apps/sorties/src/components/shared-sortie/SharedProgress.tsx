import type { SharedSortie } from "../../lib/types";
import { StudioSteps } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { progressStages, shootingInstant } from "../../lib/sortie/sharing";

/** How far a shoot is, as far as whoever has the link may know. */
export function SharedProgress({ sortie }: { sortie: SharedSortie }) {
  const t = useWords();
  const stages = progressStages({
    status: sortie.status,
    startsLocal: sortie.startsLocal,
    shootingInstant: sortie.startsLocal
      ? shootingInstant(sortie.startsLocal, sortie.timezone)
      : null,
    photoCount: sortie.photos.length,
  });
  return (
    <StudioSteps
      label={t("detail.progress")}
      steps={stages.map((stage) => ({
        ...stage,
        label: t(`stage.${stage.key}`),
      }))}
    />
  );
}
