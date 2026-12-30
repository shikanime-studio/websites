import type { SortieStatus } from "../../lib/types";
import { StudioSteps } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { statusKey } from "../../lib/sortie/sortie";
import { stepsTo } from "../../lib/sortie/steps";

/** How far the shoot is, from its request to its photos. */
export function ShootProgress({ status }: { status: SortieStatus }) {
  const t = useWords();
  return (
    <StudioSteps
      label={t("detail.progress")}
      steps={stepsTo(status).map((step) => ({
        ...step,
        label: t(statusKey("shoot", step.key)),
      }))}
    />
  );
}
